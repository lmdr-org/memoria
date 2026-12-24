import { getMachineEntry, machineSkillMd } from '#lib/server/entries.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const m = getMachineEntry(params.slug);
	if (!m || m.kind !== 'skill')
		return new Response(`No reviewed skill "${params.slug}".\n`, { status: 404 });
	return new Response(machineSkillMd(m), {
		headers: {
			'content-type': MARKDOWN,
			'cache-control': 'private, max-age=60',
			'x-memoria-revision': `r${m.number}`
		}
	});
};
