// Names of the automated checks, as reviewers and authors see them.
export const RULE_LABELS: Record<string, string> = {
	'hidden-unicode': 'Invisible characters',
	confusable: 'Look-alike characters',
	'prompt-injection': 'Instruction to a model',
	'pipe-to-shell': 'Remote script piped to a shell',
	shortener: 'Shortened link',
	'ip-url': 'Raw IP address',
	'encoded-blob': 'Encoded blob',
	destructive: 'Destructive command',
	secret: 'Secret',
	'html-comment': 'HTML comment',
	'raw-html': 'Raw HTML',
	'link-mismatch': 'Misleading link'
};
