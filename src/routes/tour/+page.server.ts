import { redirect } from '@sveltejs/kit';
import { countTokens } from '#lib/server/content.ts';
import { contextMarkdown } from '#lib/server/entries.ts';
import { getSettings, serverName } from '#lib/server/settings.ts';
import { DEMO } from '#lib/server/demo/mode.ts';
import { RUN } from '#lib/server/demo/run/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (!DEMO) redirect(307, '/about');
	const context = contextMarkdown('booking-api', [], getSettings().name);
	return { run: RUN, context, tokens: countTokens(context), server: serverName() };
};
