<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import Section from '#lib/components/Section.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	const v = form?.values;
	let name = $state(v?.name ?? '');
	let description = $state(v?.description ?? '');
	let adminName = $state(v?.adminName ?? '');
	let handle = $state(v?.handle ?? '');
	let email = $state(v?.email ?? '');
	let visibility = $state(v?.visibility ?? 'members');
	let join = $state(v?.join ?? 'invite');
	let recipePublishing = $state(v?.recipePublishing ?? 'immediate');
	let standardQuorum = $state(String(v?.standardQuorum ?? 1));
	let recipeQuorum = $state(String(v?.recipeQuorum ?? 1));
	let starters = $state(v?.starters ?? true);
	const issue = (k: string) => form?.issues?.[k as keyof typeof form.issues] as string | undefined;
</script>

<svelte:head>
	<title>Set up Memoria</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="Set up this instance"
	summary="Five decisions, then you are in. Everything here can be changed later under Admin."
/>

{#if issue('form')}<p class="flash error" role="alert">{issue('form')}</p>{/if}

<form method="POST" class="sheet wide">
	<div class="body">
		<Section id="instance" num="1" title="The instance">
			<div class="field">
				<label for="name">Name</label>
				<p class="hint" id="name-hint">
					Shown in the masthead and told to agents, e.g. “Acme engineering”.
				</p>
				<input
					id="name"
					name="name"
					required
					maxlength="40"
					bind:value={name}
					aria-describedby="name-hint"
					aria-invalid={issue('name') ? 'true' : undefined}
				/>
				{#if issue('name')}<p class="error">{issue('name')}</p>{/if}
			</div>
			<div class="field">
				<label for="description">One line about it</label>
				<input
					id="description"
					name="description"
					maxlength="200"
					bind:value={description}
					placeholder="Our standards, recipes and skills, for people and for their agents."
				/>
			</div>
		</Section>

		<Section id="admin" num="2" title="Your admin account">
			<p class="hint lead">
				An email-and-password account, so you can always get in. Single sign-on comes after, under
				Admin.
			</p>
			<div class="pair">
				<div class="field">
					<label for="adminName">Name</label>
					<input id="adminName" name="adminName" autocomplete="name" bind:value={adminName} />
				</div>
				<div class="field">
					<label for="handle">Handle</label>
					<input
						id="handle"
						name="handle"
						required
						autocomplete="username"
						bind:value={handle}
						aria-invalid={issue('handle') ? 'true' : undefined}
					/>
					{#if issue('handle')}<p class="error">{issue('handle')}</p>{/if}
				</div>
				<div class="field">
					<label for="email">Email</label>
					<input
						id="email"
						name="email"
						type="email"
						required
						autocomplete="email"
						bind:value={email}
						aria-invalid={issue('email') ? 'true' : undefined}
					/>
					{#if issue('email')}<p class="error">{issue('email')}</p>{/if}
				</div>
				<div class="field">
					<label for="password">Password</label>
					<input
						id="password"
						name="password"
						type="password"
						required
						minlength="10"
						autocomplete="new-password"
						aria-invalid={issue('password') ? 'true' : undefined}
					/>
					{#if issue('password')}<p class="error">{issue('password')}</p>{:else}<p class="hint">
							At least 10 characters.
						</p>{/if}
				</div>
			</div>
		</Section>

		<Section id="access" num="3" title="Who reads and who joins">
			<fieldset class="choices">
				<legend>Reading</legend>
				<label class="choice">
					<input type="radio" name="visibility" value="members" bind:group={visibility} /> Members only.
					Agents need an API token. For a company.
				</label>
				<label class="choice">
					<input type="radio" name="visibility" value="public" bind:group={visibility} /> Everyone, without
					an account. For a public community.
				</label>
			</fieldset>
			<fieldset class="choices">
				<legend>Joining</legend>
				<label class="choice">
					<input type="radio" name="join" value="invite" bind:group={join} /> By invitation link only.
				</label>
				<label class="choice">
					<input type="radio" name="join" value="open" bind:group={join} /> Anyone who can sign in becomes
					a member. Safe with single sign-on restricted to your organisation.
				</label>
			</fieldset>
		</Section>

		<Section id="publishing" num="4" title="How changes are published">
			<p class="hint lead">
				Agents only ever get reviewed revisions. This decides what people see in the meantime.
			</p>
			<fieldset class="choices">
				<legend>Recipes</legend>
				<label class="choice">
					<input
						type="radio"
						name="recipePublishing"
						value="immediate"
						bind:group={recipePublishing}
					/> Live for people at once, reviewed afterwards, with revert. Like a wiki.
				</label>
				<label class="choice">
					<input
						type="radio"
						name="recipePublishing"
						value="review"
						bind:group={recipePublishing}
					/> Reviewed before anyone sees them.
				</label>
			</fieldset>
			<div class="pair narrow">
				<div class="field">
					<label for="standardQuorum">Approvals for a standard or a skill</label>
					<p class="hint">
						From owners of its space, or admins. While you are alone, you approve your own.
					</p>
					<select id="standardQuorum" name="standardQuorum" bind:value={standardQuorum}>
						{#each [1, 2, 3] as n (n)}<option value={String(n)}>{n}</option>{/each}
					</select>
				</div>
				<div class="field">
					<label for="recipeQuorum">Approvals for a recipe</label>
					<p class="hint">From reviewers, owners or admins.</p>
					<select id="recipeQuorum" name="recipeQuorum" bind:value={recipeQuorum}>
						{#each [1, 2, 3] as n (n)}<option value={String(n)}>{n}</option>{/each}
					</select>
				</div>
			</div>
		</Section>

		<Section id="content" num="5" title="Starting content">
			<label class="choice">
				<input type="checkbox" name="starters" bind:checked={starters} />
				<span>
					Load the starter entries: three standards most teams share (commit messages, secrets,
					tests for bug fixes), a Postgres recipe and a skill that reviews a change against your
					standards. They wait for your approval: agents get the ones you keep.
				</span>
			</label>
			<div class="actions submit">
				<button class="button primary" type="submit">Create the instance</button>
			</div>
		</Section>
	</div>
</form>

<style>
	.field {
		max-width: 40rem;
	}

	.lead {
		margin-bottom: 1rem;
		font-size: var(--t-sm);
		color: var(--ink-3);
	}

	.pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.25rem 1.5rem;
		align-items: start;
		max-width: 46rem;
	}

	.pair .field + .field {
		margin-top: 0;
	}

	.pair.narrow {
		margin-top: 1.5rem;
		max-width: 34rem;
	}

	.choices {
		display: grid;
		gap: 0.6rem;
		max-width: var(--measure);
	}

	.choices + .choices {
		margin-top: 1.5rem;
	}

	legend {
		font-size: var(--t-sm);
		font-weight: 650;
		margin-bottom: 0.5rem;
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
		font-size: var(--t-sm);
	}

	.submit {
		margin-top: 2rem;
	}

	@media (max-width: 44rem) {
		.pair {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
