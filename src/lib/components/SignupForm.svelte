<script lang="ts">
	interface Props {
		form:
			| {
					values?: { handle: string; email: string; name: string };
					issues?: Record<string, string>;
			  }
			| null
			| undefined;
		submit: string;
	}

	let { form, submit }: Props = $props();

	// svelte-ignore state_referenced_locally
	const start = form?.values ?? { handle: '', email: '', name: '' };
	let handle = $state(start.handle);
	let email = $state(start.email);
	let name = $state(start.name);
	const issue = (k: string) => form?.issues?.[k];
</script>

<form method="POST" class="signup">
	{#if issue('form')}<p class="error" role="alert">{issue('form')}</p>{/if}
	<div class="field">
		<label for="name">Name</label>
		<input id="name" name="name" autocomplete="name" bind:value={name} />
	</div>
	<div class="field">
		<label for="handle">Handle</label>
		<p class="hint" id="handle-hint">How you appear on entries and reviews: @handle.</p>
		<input
			id="handle"
			name="handle"
			required
			autocomplete="username"
			bind:value={handle}
			aria-describedby="handle-hint"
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
		<p class="hint" id="password-hint">At least 10 characters.</p>
		<input
			id="password"
			name="password"
			type="password"
			required
			minlength="10"
			autocomplete="new-password"
			aria-describedby="password-hint"
			aria-invalid={issue('password') ? 'true' : undefined}
		/>
		{#if issue('password')}<p class="error">{issue('password')}</p>{/if}
	</div>
	<button class="button primary" type="submit">{submit}</button>
</form>

<style>
	.signup {
		display: grid;
		gap: 1rem;
		max-width: 30rem;
	}

	.signup .field + .field {
		margin-top: 0;
	}

	.signup .button {
		justify-self: start;
	}

	.error {
		color: var(--spot-text);
		font-weight: 600;
		font-size: var(--t-sm);
	}
</style>
