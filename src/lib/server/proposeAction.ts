import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import * as v from 'valibot';
import {
	MessageSchema,
	SlugSchema,
	countTokens,
	hashContent,
	parseContent,
	slugify,
	toMarkdown
} from './content.ts';
import { ActionError, getEntryBySlug, getSpace, propose } from './entries.ts';
import { lint } from './lint.ts';
import { fromContent, readForm, toContentInput } from './form.ts';
import { IMPORT_LIMIT, readImport } from './importing.ts';
import { LOCAL } from './local/mode.ts';

/**
 * Shared by "new entry" and "edit": `check` runs validation, the automated
 * checks and the agent preview without saving; `submit` files the revision.
 */
export async function proposeAction(
	event: RequestEvent,
	mode: 'check' | 'submit',
	entrySlug?: string
) {
	const user = event.locals.user;
	if (!user) redirect(303, `/login?next=${encodeURIComponent(event.url.pathname)}`);

	const values = readForm(await event.request.formData());
	const existing = entrySlug ? getEntryBySlug(entrySlug) : null;
	if (existing) values.kind = existing.kind;
	const parsed = parseContent(values.kind, toContentInput(values));
	const issues: Record<string, string> = parsed.ok ? {} : { ...parsed.issues };

	let slug: string | undefined;
	if (!entrySlug) {
		const s = v.safeParse(SlugSchema, values.slug.trim() || slugify(values.title));
		if (s.success) slug = values.slug = s.output;
		else issues.slug = s.issues[0].message;
		if (!getSpace(values.space)) issues.space = 'Choose a space.';
	}
	// Local mode keeps no history of its own: the commit message says why.
	if (LOCAL && !values.message.trim()) values.message = 'Saved from the editor';
	if (mode === 'submit') {
		const m = v.safeParse(MessageSchema, values.message);
		if (!m.success) issues.message = m.issues[0].message;
	}

	if (!parsed.ok || Object.keys(issues).length) {
		return fail(400, {
			values,
			issues,
			findings: parsed.ok ? lint(parsed.content) : [],
			preview: null,
			error: 'Some fields need attention.'
		});
	}

	const findings = lint(parsed.content);
	const markdown = toMarkdown(values.kind, parsed.content, {
		slug: slug ?? entrySlug!,
		kind: values.kind,
		space: existing ? '' : values.space,
		number: 0,
		hash: hashContent(values.kind, parsed.content),
		reviewers: []
	});
	const preview = { markdown, tokens: countTokens(markdown) };

	if (mode === 'check') return { values, issues, findings, preview, checked: true };

	try {
		const { revision, immediate } = propose(user, {
			content: parsed.content,
			message: values.message.trim(),
			slug,
			kind: values.kind,
			space: values.space,
			entrySlug,
			baseRevisionId: entrySlug ? (values.base ? Number(values.base) : null) : undefined
		});
		if (LOCAL) redirect(303, `/e/${slug ?? entrySlug}?saved`);
		redirect(303, `/r/${revision.id}?filed=${immediate ? 'live' : 'review'}`);
	} catch (e) {
		if (e instanceof ActionError) {
			return fail(e.status, {
				values,
				issues,
				findings: e.findings.length ? e.findings : findings,
				preview,
				error: e.message
			});
		}
		throw e;
	}
}

/**
 * Fills the editor from Memoria Markdown, pasted or uploaded. Nothing is saved:
 * the author reads the result, then checks and submits it as usual.
 */
export async function importAction(event: RequestEvent, entrySlug?: string) {
	if (!event.locals.user) redirect(303, `/login?next=${encodeURIComponent(event.url.pathname)}`);
	const form = await event.request.formData();
	const file = form.get('file');
	let src = String(form.get('markdown') ?? '');
	if (file instanceof File && file.size) {
		if (file.size > IMPORT_LIMIT * 4) return fail(413, { importError: 'That file is too large.' });
		src = await file.text();
	}
	if (!src.trim()) return fail(400, { importError: 'Paste an entry, or choose a Markdown file.' });
	if (src.length > IMPORT_LIMIT)
		return fail(413, {
			importError: `An entry is limited to ${IMPORT_LIMIT.toLocaleString('en')} characters.`
		});

	const into = entrySlug ? getEntryBySlug(entrySlug) : null;
	const imp = readImport(src, into);
	if (imp.lang)
		return fail(400, {
			importError: `This text is a translation (lang: ${imp.lang}). Open the entry and choose Translate to import it there.`
		});
	const fallback = Number(form.get('base')) || null;
	const values = fromContent(
		imp.kind,
		imp.space,
		imp.content,
		imp.slug,
		entrySlug ? (imp.baseRevisionId ?? fallback) : null
	);
	values.message = imp.message;
	const parsed = parseContent(imp.kind, toContentInput(values));
	return {
		values,
		issues: parsed.ok ? {} : parsed.issues,
		findings: parsed.ok ? lint(parsed.content) : [],
		preview: null,
		imported: { warnings: imp.warnings }
	};
}
