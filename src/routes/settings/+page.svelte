<script lang="ts">
	import { enhance } from '$app/forms';
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import { copyable } from '#lib/copy.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Settings · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="Settings"
	partno="@{data.handle}"
	summary="Tokens let your agents read this instance and propose entries under your name."
/>

{#if form && 'error' in form && form.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form && 'done' in form && form.done}<p class="flash ok" role="status">{form.done}</p>{/if}
{#if form && 'token' in form && form.token}
	<div class="created" {@attach copyable}>
		<p>
			<strong>Token “{form.name}” created.</strong> Copy it now: it is not shown again.
			<a href="/connect">Connect an agent</a> shows where it goes.
		</p>
		<div class="code">
			<button type="button" class="code-copy" data-copy hidden>Copy</button>
			<pre><code>{form.token}</code></pre>
		</div>
	</div>
{/if}

<div class="sheet wide">
	<div class="body">
		<Section id="tokens" num="1" title="API tokens">
			{#if data.tokens.length}
				<div class="table-scroll">
					<table class="spec stack">
						<thead>
							<tr>
								<th scope="col">Name</th><th scope="col">Created</th><th scope="col">
									Last used
								</th><th scope="col"><span class="visually-hidden">Revoke</span></th>
							</tr>
						</thead>
						<tbody>
							{#each data.tokens as t (t.id)}
								<tr>
									<td><strong>{t.name}</strong></td>
									<td data-label="Created" class="nowrap">{t.created}</td>
									<td data-label="Last used" class="nowrap">{t.used ?? 'never'}</td>
									<td class="right">
										<form method="POST" action="?/revoke" use:enhance>
											<input type="hidden" name="id" value={t.id} /><button
												class="linkish"
												type="submit"
											>
												Revoke
											</button>
										</form>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p class="muted">No token yet.</p>
			{/if}
			<form method="POST" action="?/create" use:enhance class="new">
				<label for="name" class="label">New token</label>
				<div class="row">
					<input
						id="name"
						name="name"
						required
						minlength="2"
						maxlength="60"
						placeholder="laptop, Claude Code"
					/>
					<button class="button primary" type="submit">Create token</button>
				</div>
			</form>
		</Section>

		{#if data.local}
			<Section id="password" num="2" title="Password">
				<form method="POST" action="?/password" use:enhance class="password">
					<div class="field">
						<label for="current">Current password</label>
						<input
							id="current"
							name="current"
							type="password"
							required
							autocomplete="current-password"
						/>
					</div>
					<div class="field">
						<label for="next">New password</label>
						<input
							id="next"
							name="next"
							type="password"
							required
							minlength="10"
							autocomplete="new-password"
						/>
					</div>
					<button class="button" type="submit">Change password</button>
				</form>
			</Section>
		{/if}

		<form method="POST" action="/logout" class="out">
			<button class="button" type="submit">Sign out</button>
		</form>
	</div>
</div>

<style>
	.created {
		margin-top: 2rem;
		padding-block: 1rem;
		border-top: 2px solid var(--ink);
		border-bottom: 1px solid var(--rule);
		max-width: 60rem;
	}

	.created > p {
		font-size: var(--t-sm);
	}

	.created pre {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.new {
		margin-top: 1.5rem;
		max-width: 36rem;
		display: grid;
		gap: 0.35rem;
	}

	.label {
		font-size: var(--t-sm);
		font-weight: 650;
	}

	.row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.5rem;
	}

	.password {
		display: grid;
		gap: 1rem;
		max-width: 26rem;
	}

	.password .field + .field {
		margin-top: 0;
	}

	.password .button {
		justify-self: start;
	}

	.out {
		margin-top: 3rem;
	}
</style>
