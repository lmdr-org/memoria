<script lang="ts">
	import '@fontsource-variable/archivo/wdth.css';
	import '@fontsource-variable/jetbrains-mono';
	import '#lib/styles/sheet.css';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const current = (href: string) =>
		(
			href === '/'
				? page.url.pathname === '/' || page.url.pathname.startsWith('/s/')
				: page.url.pathname.startsWith(href)
		)
			? 'page'
			: undefined;
	const bare = $derived(page.url.pathname.startsWith('/setup'));
</script>

<a class="skip" href="#main">Skip to content</a>
<div class="head-rule"></div>
<div class="frame">
	<header class="masthead">
		<a class="wordmark" href="/">{data.instance.name}</a>
		{#if !bare}
			<nav aria-label="Main">
				<a href="/" aria-current={current('/')}>Library</a>
				<a href="/projects" aria-current={current('/projects')}>Projects</a>
				<a href="/todo" aria-current={current('/todo')}>ToDo</a>
				{#if !data.demo}
					<a href="/propose" aria-current={current('/propose')}>
						{data.local ? 'New entry' : 'Propose'}
					</a>
				{/if}
				{#if !data.local}
					<a href="/changes" aria-current={current('/changes')}>Changes</a>
					<a href="/review" aria-current={current('/review')}>
						Review{#if data.inReview}<span class="count" aria-label="{data.inReview} waiting">
								{data.inReview}
							</span>{/if}
					</a>
				{/if}
				<a href="/connect" aria-current={current('/connect')}>Connect an agent</a>
				{#if data.user?.admin && !data.local}<a href="/admin" aria-current={current('/admin')}>
						Admin
					</a>{/if}
			</nav>
			<span class="account">
				{#if data.local}
					<span class="local" title="Local mode: entries are the files in {data.local.dir}/">
						{data.local.dir}/
					</span>
				{:else if data.demo}
					<span class="local">Read only</span>
				{:else if data.user}
					<a href="/u/{data.user.handle}" aria-current={current(`/u/${data.user.handle}`)}>
						@{data.user.handle}
					</a>
				{:else}
					<a
						href="/login?next={encodeURIComponent(page.url.pathname)}"
						aria-current={current('/login')}
					>
						Sign in
					</a>
				{/if}
			</span>
		{/if}
	</header>

	{#if data.demo}
		<p class="demo">
			<span class="state">Demonstration</span>
			<span>
				{data.instance.name} is invented. Read anything; nothing can be changed.
				{#if page.url.pathname !== '/tour'}<a href="/tour">See what an agent gets from it</a>{/if}
			</span>
		</p>
	{/if}

	<main id="main">
		{@render children()}
	</main>

	<footer class="foot">
		<span class="mark">
			{data.instance.name}. {data.local
				? `Entries are the files in ${data.local.dir}/; review happens in git.`
				: 'Agents only get reviewed revisions.'} Runs on
			<a href="/about">Memoria</a>.
		</span>
		{#if !bare}
			<a href="/llms.txt">llms.txt</a>
			<a href="/connect">MCP</a>
			<a href="/about">How it works</a>
		{/if}
	</footer>
</div>
