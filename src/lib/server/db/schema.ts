import { sql } from 'drizzle-orm';
import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';
import type {
	CodeRef,
	DocSection,
	EnvRow,
	Finding,
	Pitfall,
	Relation,
	Rule,
	SkillFile,
	Stage,
	Task,
	Term,
	Translations
} from '#lib/entry.ts';

const now = sql`(unixepoch() * 1000)`;
const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const user = sqliteTable(
	'user',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		provider: text('provider', {
			enum: ['local', 'oidc', 'github', 'gitlab', 'dev', 'system']
		}).notNull(),
		providerUserId: text('provider_user_id').notNull(),
		handle: text('handle').notNull().unique(),
		providerHandle: text('provider_handle').notNull(),
		name: text('name'),
		email: text('email'),
		passwordHash: text('password_hash'),
		role: text('role', { enum: ['member', 'reviewer', 'admin'] })
			.notNull()
			.default('member'),
		providerCreatedAt: timestamp('provider_created_at'),
		bannedAt: timestamp('banned_at'),
		createdAt: timestamp('created_at').notNull().default(now)
	},
	(t) => [uniqueIndex('user_provider_idx').on(t.provider, t.providerUserId)]
);

export const session = sqliteTable('session', {
	id: text('id').primaryKey(),
	userId: integer('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at').notNull()
});

export const apiToken = sqliteTable('api_token', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	userId: integer('user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	tokenHash: text('token_hash').notNull().unique(),
	createdAt: timestamp('created_at').notNull().default(now),
	lastUsedAt: timestamp('last_used_at')
});

/** Instance configuration edited from the Admin pages. */
export const setting = sqliteTable('setting', {
	key: text('key').primaryKey(),
	value: text('value', { mode: 'json' }).notNull()
});

export const invite = sqliteTable('invite', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	tokenHash: text('token_hash').notNull().unique(),
	note: text('note').notNull().default(''),
	role: text('role', { enum: ['member', 'reviewer', 'admin'] })
		.notNull()
		.default('member'),
	createdBy: integer('created_by')
		.notNull()
		.references(() => user.id),
	createdAt: timestamp('created_at').notNull().default(now),
	expiresAt: timestamp('expires_at').notNull(),
	usedAt: timestamp('used_at'),
	usedBy: integer('used_by').references(() => user.id),
	/** A password-reset link for one account rather than an invitation. */
	resetUserId: integer('reset_user_id').references(() => user.id, { onDelete: 'cascade' })
});

export const space = sqliteTable('space', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	slug: text('slug').notNull().unique(),
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	createdAt: timestamp('created_at').notNull().default(now)
});

export const spaceOwner = sqliteTable(
	'space_owner',
	{
		spaceId: integer('space_id')
			.notNull()
			.references(() => space.id, { onDelete: 'cascade' }),
		userId: integer('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.spaceId, t.userId] })]
);

export const entry = sqliteTable(
	'entry',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		slug: text('slug').notNull().unique(),
		kind: text('kind', {
			enum: ['article', 'recipe', 'standard', 'skill', 'datasheet', 'plan']
		}).notNull(),
		spaceId: integer('space_id')
			.notNull()
			.references(() => space.id),
		createdBy: integer('created_by')
			.notNull()
			.references(() => user.id),
		createdAt: timestamp('created_at').notNull().default(now),
		/** What people read. */
		currentRevisionId: integer('current_revision_id'),
		/** What agents read: the latest reviewed revision. */
		reviewedRevisionId: integer('reviewed_revision_id'),
		suspendedAt: timestamp('suspended_at')
	},
	(t) => [index('entry_space_idx').on(t.spaceId)]
);

export const revision = sqliteTable(
	'revision',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		entryId: integer('entry_id')
			.notNull()
			.references(() => entry.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		/** The current revision when this one was written. */
		parentId: integer('parent_id'),
		authorId: integer('author_id')
			.notNull()
			.references(() => user.id),
		status: text('status', {
			enum: ['pending', 'current', 'superseded', 'rejected', 'withdrawn', 'reverted']
		})
			.notNull()
			.default('pending'),
		message: text('message').notNull(),
		title: text('title').notNull(),
		summary: text('summary').notNull(),
		environment: text('environment', { mode: 'json' }).$type<EnvRow[]>().notNull(),
		trigger: text('trigger').notNull().default(''),
		steps: text('steps').notNull().default(''),
		verify: text('verify').notNull().default(''),
		pitfalls: text('pitfalls', { mode: 'json' }).$type<Pitfall[]>().notNull(),
		rules: text('rules', { mode: 'json' }).$type<Rule[]>().notNull(),
		examples: text('examples').notNull().default(''),
		files: text('files', { mode: 'json' }).$type<SkillFile[]>().notNull(),
		notes: text('notes').notNull().default(''),
		tags: text('tags', { mode: 'json' }).$type<string[]>().notNull(),
		verifiedOn: text('verified_on'),
		/** Any kind: the project datasheet this entry belongs to. */
		project: text('project'),
		/** Datasheets: what they describe, and their parts. */
		about: text('about', { enum: ['project', 'feature', 'domain'] }),
		facts: text('facts', { mode: 'json' }).$type<string[]>().notNull().default([]),
		codeMap: text('code_map', { mode: 'json' }).$type<CodeRef[]>().notNull().default([]),
		glossary: text('glossary', { mode: 'json' }).$type<Term[]>().notNull().default([]),
		sections: text('sections', { mode: 'json' }).$type<DocSection[]>().notNull().default([]),
		/** Articles: the whole text. */
		body: text('body').notNull().default(''),
		/** Articles and datasheets: the same text in other languages, for people. */
		translations: text('translations', { mode: 'json' })
			.$type<Translations>()
			.notNull()
			.default({}),
		/** Project datasheets: the group it is part of, and the projects it is built on. */
		partOf: text('part_of'),
		uses: text('uses', { mode: 'json' }).$type<Relation[]>().notNull().default([]),
		/** Plans: the version aimed at, where the plan stands, its tasks. */
		target: text('target').notNull().default(''),
		stage: text('stage', { enum: ['planned', 'active', 'done', 'dropped'] }).$type<Stage>(),
		tasks: text('tasks', { mode: 'json' }).$type<Task[]>().notNull().default([]),
		hash: text('hash').notNull(),
		tokens: integer('tokens').notNull(),
		lint: text('lint', { mode: 'json' }).$type<Finding[]>().notNull(),
		createdAt: timestamp('created_at').notNull().default(now),
		/** When it became current. */
		publishedAt: timestamp('published_at'),
		/** When the quorum approved it. */
		reviewedAt: timestamp('reviewed_at'),
		closedAt: timestamp('closed_at')
	},
	(t) => [
		uniqueIndex('revision_number_idx').on(t.entryId, t.number),
		index('revision_status_idx').on(t.status)
	]
);

export const review = sqliteTable(
	'review',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		revisionId: integer('revision_id')
			.notNull()
			.references(() => revision.id, { onDelete: 'cascade' }),
		reviewerId: integer('reviewer_id')
			.notNull()
			.references(() => user.id),
		verdict: text('verdict', { enum: ['approve', 'object'] }).notNull(),
		comment: text('comment').notNull().default(''),
		createdAt: timestamp('created_at').notNull().default(now)
	},
	(t) => [uniqueIndex('review_unique_idx').on(t.revisionId, t.reviewerId)]
);

/** [[slug]] links in the current revision of each entry. */
export const link = sqliteTable(
	'link',
	{
		fromEntryId: integer('from_entry_id')
			.notNull()
			.references(() => entry.id, { onDelete: 'cascade' }),
		toSlug: text('to_slug').notNull()
	},
	(t) => [primaryKey({ columns: [t.fromEntryId, t.toSlug] }), index('link_to_idx').on(t.toSlug)]
);

export const report = sqliteTable('report', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	entryId: integer('entry_id')
		.notNull()
		.references(() => entry.id, { onDelete: 'cascade' }),
	revisionId: integer('revision_id')
		.notNull()
		.references(() => revision.id),
	reporterId: integer('reporter_id')
		.notNull()
		.references(() => user.id),
	reason: text('reason').notNull(),
	createdAt: timestamp('created_at').notNull().default(now),
	resolvedAt: timestamp('resolved_at'),
	resolvedBy: integer('resolved_by').references(() => user.id),
	resolution: text('resolution')
});

export type User = typeof user.$inferSelect;
export type Space = typeof space.$inferSelect;
export type Entry = typeof entry.$inferSelect;
export type Revision = typeof revision.$inferSelect;
export type Review = typeof review.$inferSelect;
export type Report = typeof report.$inferSelect;
