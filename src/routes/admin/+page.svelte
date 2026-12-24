<script lang="ts">
	import { enhance } from '$app/forms';
	import Section from '#lib/components/Section.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	// svelte-ignore state_referenced_locally
	const s = data.settings;
	let name = $state(s.name);
	let description = $state(s.description);
	let visibility = $state(s.visibility);
	let join = $state(s.join);
	let localAccounts = $state(s.localAccounts);
	let recipePublishing = $state(s.recipePublishing);
	let recipeQuorum = $state(s.recipeQuorum);
	let standardQuorum = $state(s.standardQuorum);
	let reviewerAfter = $state(s.reviewerAfter);
	let maxPending = $state(s.maxPending);
	let selfReview = $state(s.selfReview);
	const anyProvider = $derived(
		!!(data.providers.oidc || data.providers.github || data.providers.gitlab)
	);
</script>

<svelte:head><title>Admin · {data.instance.name}</title></svelte:head>

{#if form?.error}<p class="flash error" role="alert">{form.error}</p>{/if}
{#if form?.saved}<p class="flash ok" role="status">Saved.</p>{/if}

<form
	method="POST"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
	class="settings"
>
	<Section id="instance" title="Instance">
		<div class="field">
			<label for="name">Name</label>
			<input id="name" name="name" maxlength="40" required bind:value={name} />
		</div>
		<div class="field">
			<label for="description">One line about it</label>
			<p class="hint">Shown on the home page and at the top of llms.txt.</p>
			<input id="description" name="description" maxlength="200" bind:value={description} />
		</div>
	</Section>

	<Section id="access" title="Access">
		<fieldset class="choices">
			<legend>Reading</legend>
			<label class="choice">
				<input type="radio" name="visibility" value="members" bind:group={visibility} /> Members only;
				agents need an API token
			</label>
			<label class="choice">
				<input type="radio" name="visibility" value="public" bind:group={visibility} /> Everyone, without
				an account
			</label>
		</fieldset>
		<fieldset class="choices">
			<legend>Joining</legend>
			<label class="choice">
				<input type="radio" name="join" value="invite" bind:group={join} /> By invitation link only
			</label>
			<label class="choice">
				<input type="radio" name="join" value="open" bind:group={join} /> Anyone who can sign in becomes
				a member
			</label>
		</fieldset>
		<label class="choice single">
			<input type="checkbox" name="localAccounts" bind:checked={localAccounts} />
			<span>
				Email and password accounts{#if !anyProvider}<span class="muted">
						, the only way in until a provider is configured
					</span>{/if}
			</span>
		</label>
	</Section>

	<Section id="publishing" title="Publishing">
		<fieldset class="choices">
			<legend>Recipes</legend>
			<label class="choice">
				<input
					type="radio"
					name="recipePublishing"
					value="immediate"
					bind:group={recipePublishing}
				/> Live for people at once, reviewed afterwards
			</label>
			<label class="choice">
				<input type="radio" name="recipePublishing" value="review" bind:group={recipePublishing} /> Reviewed
				before anyone sees them
			</label>
		</fieldset>
		<div class="numbers">
			<div class="field">
				<label for="standardQuorum">Approvals for a standard or a skill</label>
				<input
					id="standardQuorum"
					name="standardQuorum"
					type="number"
					min="1"
					max="5"
					bind:value={standardQuorum}
				/>
			</div>
			<div class="field">
				<label for="recipeQuorum">Approvals for a recipe</label>
				<input
					id="recipeQuorum"
					name="recipeQuorum"
					type="number"
					min="1"
					max="5"
					bind:value={recipeQuorum}
				/>
			</div>
			<div class="field">
				<label for="reviewerAfter">Reviewed recipes that make a member a reviewer</label>
				<p class="hint">0 turns it off; admins can always grant the role.</p>
				<input
					id="reviewerAfter"
					name="reviewerAfter"
					type="number"
					min="0"
					max="100"
					bind:value={reviewerAfter}
				/>
			</div>
			<div class="field">
				<label for="maxPending">Revisions in review per person</label>
				<input
					id="maxPending"
					name="maxPending"
					type="number"
					min="1"
					max="100"
					bind:value={maxPending}
				/>
			</div>
		</div>
		<label class="choice single">
			<input type="checkbox" name="selfReview" bind:checked={selfReview} />
			<span>
				Authors who may approve can approve their own revisions, even when others could<span
					class="muted"
				>
					. While nobody else can, they always may. The sign-off and what agents read say so.
				</span>
			</span>
		</label>
		<div class="actions submit">
			<button class="button primary" type="submit">Save settings</button>
		</div>
	</Section>
</form>

<style>
	.field {
		max-width: 40rem;
	}

	.choices {
		display: grid;
		gap: 0.5rem;
	}

	.choices + .choices,
	.single {
		margin-top: 1.25rem;
	}

	legend {
		font-size: var(--t-sm);
		font-weight: 650;
		margin-bottom: 0.4rem;
	}

	.numbers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 18rem));
		gap: 1.25rem 1.5rem;
		margin-top: 1.5rem;
		align-items: end;
	}

	.numbers .field + .field {
		margin-top: 0;
	}

	.numbers input {
		max-width: 8rem;
	}

	.submit {
		margin-top: 2rem;
	}

	@media (max-width: 44rem) {
		.numbers {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
