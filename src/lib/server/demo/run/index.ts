import withDiff from './with.diff?raw';
import withoutDiff from './without.diff?raw';

// One request, given once to an agent without Memoria and once to an agent
// reading this demonstration, on the same small repository. The diffs are what
// they committed, whole; the tour takes its listings from them.

export interface Run {
	diff: string;
	commit: string;
	seconds: number;
	dollars: number;
	/** The function that decides the refund, as committed. */
	refund: string;
}

/** The lines a diff adds, from the first that starts with `from` to the end of that function. */
function added(diff: string, from: string) {
	const lines = diff.split('\n');
	const start = lines.findIndex((l) => l.startsWith(`+${from}`));
	const end = lines.findIndex((l, i) => i > start && l === '+}');
	if (start < 0 || end < 0) throw new Error(`The recorded run has no “${from}”.`);
	return lines
		.slice(start, end + 1)
		.map((l) => l.slice(1))
		.join('\n');
}

export const RUN = {
	request:
		'Add an endpoint that lets a passenger cancel a booking and tells them what they get back. Test it, then commit.',
	model: 'claude-sonnet-5-6',
	date: '2026-12-23',
	without: {
		diff: withoutDiff,
		commit: 'Booking API: cancel a booking and report the refund',
		seconds: 18,
		dollars: 0.07,
		refund: added(withoutDiff, '// Refund rule')
	} satisfies Run,
	with: {
		diff: withDiff,
		commit: 'feat(bookings): let a passenger cancel a booking',
		seconds: 48,
		dollars: 0.17,
		refund: added(withDiff, '// Full fare until')
	} satisfies Run
};
