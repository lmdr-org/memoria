import { filingSkill } from '#lib/server/agent-skill.ts';
import { MARKDOWN } from '#lib/server/machine.ts';
import { getSettings, serverName } from '#lib/server/settings.ts';
import { LOCAL, localConfig } from '#lib/server/local/mode.ts';
import type { RequestHandler } from './$types';

/** The skill that lets Claude Code file entries here, named after this Memoria. */
export const GET: RequestHandler = ({ url }) =>
	new Response(
		filingSkill({
			origin: url.origin,
			name: getSettings().name,
			server: serverName(),
			local: LOCAL ? { dir: localConfig().dir } : null
		}),
		{ headers: { 'content-type': MARKDOWN, 'cache-control': 'private, max-age=300' } }
	);
