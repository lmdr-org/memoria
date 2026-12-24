<script lang="ts" module>
	import type { StateName } from '#lib/entry.ts';

	const LABELS: Record<StateName, string> = {
		reviewed: 'Reviewed',
		unreviewed: 'Not reviewed',
		preview: 'Preview',
		pending: 'In review',
		superseded: 'Superseded',
		rejected: 'Rejected',
		withdrawn: 'Withdrawn',
		reverted: 'Reverted',
		suspended: 'Suspended',
		objected: 'Objected'
	};
</script>

<script lang="ts">
	let { state }: { state: StateName } = $props();
</script>

<span class="state {state}">{LABELS[state]}</span>
