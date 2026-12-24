<script lang="ts">
	import { page } from '$app/state';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const tabs = [
		{ href: '/admin', label: 'Settings' },
		{ href: '/admin/spaces', label: 'Spaces' },
		{ href: '/admin/people', label: 'People' },
		{ href: '/admin/sign-in', label: 'Sign-in' }
	];
</script>

<SheetHead
	title="Admin"
	summary="How {data.instance
		.name} runs: who reads and joins, how changes are published, its spaces, its people and how they sign in."
/>

<nav class="tabs" aria-label="Admin">
	{#each tabs as t (t.href)}
		<a href={t.href} aria-current={page.url.pathname === t.href ? 'page' : undefined}>{t.label}</a>
	{/each}
</nav>

{@render children()}

<style>
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 2rem;
		padding-top: 1.25rem;
		border-bottom: 1px solid var(--rule);
	}

	.tabs a {
		padding-block: 0.4rem 0.55rem;
		margin-bottom: -1px;
		font-weight: 600;
		color: var(--ink-2);
		text-decoration: none;
		border-bottom: 2px solid transparent;
	}

	.tabs a:hover {
		color: var(--ink);
	}

	.tabs a[aria-current] {
		color: var(--ink);
		border-bottom-color: var(--ink);
	}
</style>
