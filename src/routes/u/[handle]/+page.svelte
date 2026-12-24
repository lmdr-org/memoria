<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import State from '#lib/components/State.svelte';
	import { KIND_LABELS, counted } from '#lib/entry.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const u = $derived(data.user);
	const providerName: Record<string, string> = {
		local: 'email account',
		oidc: 'single sign-on',
		github: 'GitHub',
		gitlab: 'GitLab',
		dev: 'dev account',
		system: 'system account'
	};
</script>

<svelte:head><title>@{u.handle} · {data.instance.name}</title></svelte:head>

<SheetHead title="@{u.handle}" summary={u.name ?? undefined} partno={u.role}>
	{#snippet docline()}
		{providerName[u.provider] ?? u.provider}{#if u.since}, since {u.since}{/if} · joined {u.joined}
		{#if u.banned}· <span class="state suspended">Suspended</span>{/if}
	{/snippet}
</SheetHead>

<div class="sheet">
	<div class="body">
		<Section id="authored" num="1" title="Revisions" aux={counted(data.accepted, 'reviewed')}>
			{#if data.authored.length}
				<div class="table-scroll">
					<table class="spec stack">
						<thead>
							<tr>
								<th scope="col">Entry</th><th scope="col">Rev</th><th scope="col">Change</th><th
									scope="col"
								>
									Filed
								</th><th scope="col">State</th>
							</tr>
						</thead>
						<tbody>
							{#each data.authored as a (a.id)}
								<tr>
									<td>
										<a class="row-link" href="/e/{a.slug}?rev={a.number}">{a.title}</a><span
											class="sub"
										>
											<span class="kind">{KIND_LABELS[a.kind].one}</span>
										</span>
									</td>
									<td class="nowrap"><a href="/r/{a.id}">r{a.number}</a></td>
									<td data-label="Change">{a.message}</td>
									<td data-label="Filed" class="nowrap">{a.createdAt}</td>
									<td><State state={a.state} /></td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="muted">No revision yet.</p>
			{/if}
		</Section>

		<Section id="reviewed" num="2" title="Reviews">
			{#if data.reviewed.length}
				<div class="table-scroll">
					<table class="spec stack">
						<thead>
							<tr>
								<th scope="col">Entry</th><th scope="col">Rev</th><th scope="col">Verdict</th><th
									scope="col"
								>
									Date
								</th>
							</tr>
						</thead>
						<tbody>
							{#each data.reviewed as r (r.revisionId)}
								<tr>
									<td><a class="row-link" href="/r/{r.revisionId}">{r.title}</a></td>
									<td class="nowrap">r{r.number}</td>
									<td data-label="Verdict">
										<span class="state" class:objected={r.verdict === 'object'}>
											{r.verdict === 'approve' ? 'Approved' : 'Objected'}
										</span>
									</td>
									<td data-label="Date" class="nowrap">{r.createdAt}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="muted">No review yet.</p>
			{/if}
		</Section>
	</div>

	<aside aria-label="Account">
		<section class="info">
			<h2>Role</h2>
			<dl>
				<dt>Role</dt>
				<dd>{u.role}</dd>
				<dt>Owns</dt>
				<dd>
					{#if data.owns.length}{#each data.owns as s, i (s.slug)}{i ? ', ' : ''}<a
								href="/s/{s.slug}"
							>
								{s.name}
							</a>{/each}{:else}<span class="muted">no space</span>{/if}
				</dd>
			</dl>
			{#if data.viewerAdmin && !data.self}<p>
					<a href="/admin/people">Change role or suspend</a>
				</p>{/if}
		</section>
		{#if data.self}
			<section class="info">
				<h2>You</h2>
				<ul>
					<li><a href="/settings">Tokens and password</a></li>
					<li><a href="/connect">Connect an agent</a></li>
				</ul>
			</section>
		{/if}
	</aside>
</div>

<style>
	.objected {
		color: var(--spot-text);
	}

	td .sub {
		display: block;
		margin-top: 0.15rem;
	}
</style>
