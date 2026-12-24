import type { Attachment } from 'svelte/attachments';

let counter = 0;

/**
 * Draws the Mermaid diagrams inside a node, in the sheet's own ink and paper.
 * Mermaid loads only on pages that have a diagram. Pass something that changes
 * with the content, so new diagrams are drawn after a navigation.
 */
export const diagrams =
	(key: unknown): Attachment<HTMLElement> =>
	(node) => {
		void key;
		const figures = [...node.querySelectorAll<HTMLElement>('figure[data-mermaid]')];
		if (!figures.length) return;
		let cancelled = false;
		(async () => {
			const { default: mermaid } = await import('mermaid');
			const css = getComputedStyle(document.documentElement);
			const v = (name: string) => css.getPropertyValue(name).trim();
			mermaid.initialize({
				startOnLoad: false,
				securityLevel: 'strict',
				theme: 'base',
				fontFamily: v('--sans'),
				themeVariables: {
					background: v('--paper'),
					primaryColor: v('--paper'),
					primaryTextColor: v('--ink'),
					primaryBorderColor: v('--ink'),
					secondaryColor: v('--wash'),
					tertiaryColor: v('--wash'),
					lineColor: v('--ink-2'),
					textColor: v('--ink'),
					noteBkgColor: v('--wash'),
					noteBorderColor: v('--rule'),
					fontSize: '14px'
				}
			});
			for (const figure of figures) {
				if (cancelled || figure.dataset.drawn) continue;
				const source = figure.querySelector('code')?.textContent ?? '';
				try {
					const { svg } = await mermaid.render(`diagram-${++counter}`, source);
					if (cancelled) return;
					figure.innerHTML = svg;
					figure.dataset.drawn = '';
				} catch {
					figure.dataset.failed = '';
				}
			}
		})();
		return () => {
			cancelled = true;
		};
	};
