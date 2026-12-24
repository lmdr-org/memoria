import { listMachineEntries, machineSkillMd } from '#lib/server/entries.ts';
import { zip } from '#lib/server/zip.ts';
import type { RequestHandler } from './$types';

/** Every reviewed skill, one folder each: unzip into a .claude/skills/ directory. */
export const GET: RequestHandler = () => {
	const skills = listMachineEntries('skill');
	const body = zip(
		skills.flatMap((m) => [
			{ path: `${m.slug}/SKILL.md`, content: machineSkillMd(m) },
			...m.content.files.map((f) => ({ path: `${m.slug}/${f.path}`, content: f.content }))
		])
	);
	return new Response(body, {
		headers: {
			'content-type': 'application/zip',
			'content-disposition': 'attachment; filename="skills.zip"',
			'cache-control': 'private, max-age=60'
		}
	});
};
