import { getMachineEntry, machineSkillMd } from '#lib/server/entries.ts';
import { zip } from '#lib/server/zip.ts';
import type { RequestHandler } from './$types';

/** The skill as a folder: unzip it into ~/.claude/skills/ or a project's .claude/skills/. */
export const GET: RequestHandler = ({ params }) => {
	const m = getMachineEntry(params.slug);
	if (!m || m.kind !== 'skill')
		return new Response(`No reviewed skill "${params.slug}".\n`, { status: 404 });
	const body = zip([
		{ path: `${m.slug}/SKILL.md`, content: machineSkillMd(m) },
		...m.content.files.map((f) => ({ path: `${m.slug}/${f.path}`, content: f.content }))
	]);
	return new Response(body, {
		headers: {
			'content-type': 'application/zip',
			'content-disposition': `attachment; filename="${m.slug}.zip"`,
			'cache-control': 'private, max-age=60'
		}
	});
};
