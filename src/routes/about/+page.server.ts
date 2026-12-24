import { getSettings } from '#lib/server/settings.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const s = getSettings();
	return {
		recipeQuorum: s.recipeQuorum,
		standardQuorum: s.standardQuorum,
		recipeImmediate: s.recipePublishing === 'immediate',
		reviewerAfter: s.reviewerAfter,
		maxPending: s.maxPending,
		selfReview: s.selfReview
	};
};
