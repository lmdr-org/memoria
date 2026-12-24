import type { Cookies } from '@sveltejs/kit';
import { isLang, type Lang } from '#lib/entry.ts';

export const LANG_COOKIE = 'lang';

/**
 * The language a visitor reads in: the one a link asks for, which is then
 * remembered, else the last one chosen, else English. A link without ?lang
 * opens in English for anyone who never chose, so it can be shared as is.
 */
export function readingLang({ url, cookies }: { url: URL; cookies: Cookies }): Lang {
	const asked = url.searchParams.get('lang');
	if (isLang(asked)) {
		cookies.set(LANG_COOKIE, asked, {
			path: '/',
			maxAge: 60 * 60 * 24 * 365,
			httpOnly: true,
			sameSite: 'lax',
			secure: url.protocol === 'https:'
		});
		return asked;
	}
	const kept = cookies.get(LANG_COOKIE);
	return isLang(kept) ? kept : 'en';
}
