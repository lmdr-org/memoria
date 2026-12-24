<script lang="ts">
	import { enhance } from '$app/forms';
	import Section from '#lib/components/Section.svelte';
	import { copyable } from '#lib/copy.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const providerName: Record<string, string> = {
		local: 'Email',
		oidc: 'SSO',
		github: 'GitHub',
		gitlab: 'GitLab',
		dev: 'Dev'
	};
</script>

<svelte:head><title>People · Admin · {data.instance.name}</title></svelte:head>

{#if form && 'error' in form && form.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form && 'done' in form && form.done}<p class="flash ok" role="status">{form.done}</p>{/if}
{#if form && 'link' in form && form.link}
	<div class="link" {@attach copyable}>
		<p>
			{#if form.linkKind === 'reset'}Password reset link for @{form.handle}{:else}Invitation link{/if},
			valid {form.days}
			days and usable once. Send it yourself: it is not shown again.
		</p>
		<div class="code">
			<button type="button" class="code-copy" data-copy hidden>Copy</button>
			<pre><code>{form.link}</code></pre>
		</div>
	</div>
{/if}

<Section id="invite" title="Invite someone">
	<form method="POST" action="?/invite" use:enhance class="invite">
		<div class="field">
			<label for="note">Who it is for</label>
			<input id="note" name="note" placeholder="Jane, backend team" />
		</div>
		<div class="field">
			<label for="role">Role</label>
			<select id="role" name="role">
				<option value="member">member</option>
				<option value="reviewer">reviewer</option>
				<option value="admin">admin</option>
			</select>
		</div>
		<div class="field">
			<label for="days">Valid for</label>
			<select id="days" name="days">
				<option value="1">1 day</option>
				<option value="7" selected>7 days</option>
				<option value="30">30 days</option>
			</select>
		</div>
		<button class="button primary" type="submit">Create a link</button>
	</form>
	{#if data.invites.length}
		<table class="spec stack invites">
			<thead>
				<tr>
					<th scope="col">For</th><th scope="col">Role</th><th scope="col">Expires</th><th
						scope="col"
					>
						<span class="visually-hidden">Revoke</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{#each data.invites as i (i.id)}
					<tr>
						<td>{i.note || 'unnamed'}</td>
						<td data-label="Role">{i.role}</td>
						<td data-label="Expires" class="nowrap">{i.expires}</td>
						<td class="right">
							<form method="POST" action="?/revoke" use:enhance>
								<input type="hidden" name="id" value={i.id} /><button class="linkish">
									Revoke
								</button>
							</form>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</Section>

<Section id="people" title="Members">
	<div class="table-scroll">
		<table class="spec stack">
			<thead>
				<tr>
					<th scope="col">Member</th>
					<th scope="col">Sign-in</th>
					<th scope="col">Joined</th>
					<th scope="col">Role</th>
					<th scope="col"><span class="visually-hidden">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each data.users as u (u.id)}
					<tr class:banned={u.banned}>
						<td>
							<a class="row-link" href="/u/{u.handle}">@{u.handle}</a>
							<span class="sub">{u.name ?? ''}{u.name && u.email ? ' · ' : ''}{u.email ?? ''}</span>
						</td>
						<td data-label="Sign-in">{providerName[u.provider] ?? u.provider}</td>
						<td data-label="Joined" class="nowrap">{u.joined}</td>
						<td>
							{#if u.id === data.me}
								{u.role} <span class="muted">(you)</span>
							{:else}
								<form method="POST" action="?/role" use:enhance class="inline">
									<input type="hidden" name="handle" value={u.handle} />
									<label class="visually-hidden" for="role-{u.id}">Role of @{u.handle}</label>
									<select id="role-{u.id}" name="role" value={u.role}>
										<option value="member">member</option>
										<option value="reviewer">reviewer</option>
										<option value="admin">admin</option>
									</select>
									<button class="linkish" type="submit">Set</button>
								</form>
							{/if}
						</td>
						<td class="right acts">
							{#if u.id !== data.me}
								{#if u.provider === 'local'}
									<form method="POST" action="?/reset" use:enhance>
										<input type="hidden" name="id" value={u.id} /><button class="linkish">
											Reset link
										</button>
									</form>
								{/if}
								<form method="POST" action="?/ban" use:enhance>
									<input type="hidden" name="handle" value={u.handle} />
									<input type="hidden" name="banned" value={u.banned ? '0' : '1'} />
									<button class="linkish">{u.banned ? 'Lift suspension' : 'Suspend'}</button>
								</form>
							{/if}
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</Section>

<style>
	.link {
		margin-top: 1.5rem;
		padding-block: 1rem;
		border-top: 2px solid var(--ink);
		border-bottom: 1px solid var(--rule);
	}

	.link > p {
		font-size: var(--t-sm);
	}

	.link pre {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.invite {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto;
		gap: 0.75rem;
		align-items: end;
	}

	.invite .field + .field {
		margin-top: 0;
	}

	.invites {
		margin-top: 1.5rem;
	}

	.inline {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}

	.inline select {
		width: auto;
		min-height: 2.1rem;
		padding-block: 0.25rem;
	}

	.acts {
		white-space: nowrap;
	}

	.acts form {
		display: inline;
		margin-left: 1rem;
	}

	tr.banned td:first-child .row-link {
		text-decoration: line-through;
		color: var(--ink-3);
	}

	@media (max-width: 44rem) {
		.invite {
			grid-template-columns: minmax(0, 1fr);
		}

		.acts form {
			margin: 0 1rem 0 0;
		}
	}
</style>
