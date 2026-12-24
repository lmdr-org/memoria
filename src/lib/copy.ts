import type { Attachment } from 'svelte/attachments';

/** Reveals the copy buttons rendered next to code blocks and makes them work. */
export const copyable: Attachment<HTMLElement> = (node) => {
	if (!navigator.clipboard) return;
	for (const b of node.querySelectorAll<HTMLButtonElement>('button[data-copy]')) b.hidden = false;

	const timers = new Map<HTMLButtonElement, number>();
	const onclick = async (event: MouseEvent) => {
		const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-copy]');
		if (!button) return;
		const code = button.parentElement?.querySelector('pre code, pre');
		if (!code) return;
		try {
			await navigator.clipboard.writeText(code.textContent ?? '');
			button.textContent = 'Copied';
			button.dataset.copied = '';
		} catch {
			button.textContent = 'Copy failed';
		}
		clearTimeout(timers.get(button));
		timers.set(
			button,
			window.setTimeout(() => {
				button.textContent = 'Copy';
				delete button.dataset.copied;
			}, 1600)
		);
	};
	node.addEventListener('click', onclick);
	return () => {
		node.removeEventListener('click', onclick);
		for (const t of timers.values()) clearTimeout(t);
	};
};
