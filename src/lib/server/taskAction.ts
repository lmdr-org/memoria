import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { ActionError, changeTasks, titleOf } from './entries.ts';
import { renderInline, renderMarkdown, resolveWikiLinks } from './markdown.ts';
import { whoLabel, type Task } from '#lib/entry.ts';

/** A task as people read it: its text and details rendered, links resolved. */
export function renderTask(t: Task) {
	const title = (slug: string) => titleOf(slug);
	return {
		id: t.id,
		done: t.done,
		doneOn: t.doneOn,
		who: t.who,
		whoLabel: whoLabel(t.who),
		project: t.project,
		html: resolveWikiLinks(renderInline(t.text), title),
		details: t.details ? resolveWikiLinks(renderMarkdown(t.details), title) : ''
	};
}

export type RenderedTask = ReturnType<typeof renderTask>;

const field = (form: FormData, key: string) => {
	const v = form.get(key);
	return typeof v === 'string' ? v : '';
};

/**
 * Ticks or unticks one task, or adds one, from a plan's page or the ToDo
 * page. A tick is served to agents at once; a new task waits for review.
 */
export async function taskAction(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) redirect(303, `/login?next=${encodeURIComponent(event.url.pathname)}`);
	const form = await event.request.formData();
	const plan = field(form, 'plan').trim().toLowerCase();
	const text = field(form, 'text');
	// What was typed stays in the form when it is refused.
	const draft = text.trim()
		? {
				text,
				who: field(form, 'who'),
				project: field(form, 'project'),
				details: field(form, 'details')
			}
		: null;
	try {
		if (text.trim()) {
			const r = changeTasks(user, plan, {
				add: [
					{
						text,
						who: field(form, 'who'),
						project: field(form, 'project').trim() || null,
						details: field(form, 'details')
					}
				]
			});
			return { task: { plan, said: r.said } };
		}
		const id = Number(field(form, 'task'));
		if (!Number.isInteger(id) || id < 1)
			return fail(400, { taskError: 'Which task?', plan, draft });
		const r = changeTasks(
			user,
			plan,
			field(form, 'done') === '1' ? { tick: [id] } : { untick: [id] }
		);
		return { task: { plan, said: r.said } };
	} catch (e) {
		if (e instanceof ActionError) return fail(e.status, { taskError: e.message, plan, draft });
		throw e;
	}
}
