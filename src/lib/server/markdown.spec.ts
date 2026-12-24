import { describe, expect, it } from 'vitest';
import { renderMarkdown, renderSteps } from './markdown.ts';

describe('markdown', () => {
	it('never renders raw HTML', () => {
		const html = renderMarkdown('Hello <script>alert(1)</script> and <b>bold</b>');
		expect(html).not.toContain('<script>');
		expect(html).not.toContain('<b>');
		expect(html).toContain('&lt;script&gt;');
	});

	it('drops unsafe link targets and marks external links', () => {
		expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('href');
		expect(renderMarkdown('[x](https://example.org)')).toContain(
			'rel="nofollow ugc noopener noreferrer"'
		);
	});

	it('highlights known languages and labels the block', () => {
		const html = renderMarkdown('```sh\nqm resize 101 scsi0 +20G\n```');
		expect(html).not.toContain('code-lang');
		expect(renderMarkdown('```yaml\na: 1\n```')).toContain('class="code-lang">yaml<');
		expect(html).toContain('--code-');
		expect(html).toContain('data-copy');
	});

	it('splits the procedure into steps around prose', () => {
		const s = renderSteps(
			'Back up first.\n\n1. Grow:\n   ```sh\n   qm resize 101 scsi0 +20G\n   ```\n2. Check `lsblk`.\n\n   Then reboot.\n\nDone.'
		);
		expect(s.items).toHaveLength(2);
		expect(s.intro).toContain('Back up first.');
		expect(s.outro).toContain('Done.');
		expect(s.items[0]).toContain('scsi0');
		expect(s.items[1]).toContain('<code>lsblk</code>');
		expect(s.items[1]).toContain('Then reboot.');
	});
});
