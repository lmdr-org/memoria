import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	js.configs.recommended,
	ts.configs.recommended,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: { globals: { ...globals.browser, ...globals.node } },
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		rules: {
			// Memoria is served from the root of its origin, so plain paths are already resolved.
			'svelte/no-navigation-without-resolve': 'off'
		}
	},
	{
		// These render HTML produced by src/lib/server/markdown.ts, which escapes raw HTML
		// and filters link targets before anything reaches {@html}.
		files: [
			'src/lib/components/Steps.svelte',
			'src/lib/components/Pitfalls.svelte',
			'src/lib/components/Rules.svelte',
			'src/lib/components/SkillFiles.svelte',
			'src/lib/components/ArticleEditor.svelte',
			'src/lib/components/TaskList.svelte',
			'src/routes/e/[[]slug]/+page.svelte'
		],
		rules: { 'svelte/no-at-html-tags': 'off' }
	}
);
