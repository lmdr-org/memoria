/** Handles: what appears after @ and in profile URLs. */
export function handleProblem(handle: string) {
	if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(handle))
		return 'A handle is 2 to 30 lowercase letters, digits or dashes.';
	if (['seed', 'example', 'admin', 'system', 'memoria'].includes(handle))
		return 'This handle is reserved.';
	return null;
}

export function emailProblem(email: string) {
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200)
		return 'Enter a valid email address.';
	return null;
}
