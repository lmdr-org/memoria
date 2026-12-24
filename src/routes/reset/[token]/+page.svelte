<script lang="ts">
	import SheetHead from '#lib/components/SheetHead.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>New password · {data.instance.name}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<SheetHead
	title="Choose a new password"
	summary="Every other session of this account is signed out."
/>

<form method="POST" class="reset">
	<div class="field">
		<label for="password">New password</label>
		<p class="hint" id="password-hint">At least 10 characters.</p>
		<input
			id="password"
			name="password"
			type="password"
			required
			minlength="10"
			autocomplete="new-password"
			aria-describedby="password-hint"
			aria-invalid={form?.error ? 'true' : undefined}
		/>
		{#if form?.error}<p class="error">{form.error}</p>{/if}
	</div>
	<button class="button primary" type="submit">Set the password</button>
</form>

<style>
	.reset {
		display: grid;
		gap: 1rem;
		max-width: 30rem;
		padding-top: 2rem;
	}

	.reset .button {
		justify-self: start;
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
		font-size: var(--t-sm);
	}
</style>
