import {
	createHash,
	randomBytes,
	scrypt as scryptCb,
	timingSafeEqual,
	type ScryptOptions
} from 'node:crypto';
import { and, count, desc, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import { MEMORIA_ADMINS } from '$app/env/private';
import { db } from './db/index.ts';
import { apiToken, invite, session, user, type User } from './db/schema.ts';
import { getSettings } from './settings.ts';

const DAY = 86_400_000;
export const SESSION_COOKIE = 'memoria_session';
export const INVITE_COOKIE = 'memoria_invite';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export function randomToken(bytes = 20) {
	return randomBytes(bytes).toString('base64url');
}

export class AuthError extends Error {}

/* ---------------------------------------------------------------- sessions */

export function createSession(userId: number) {
	const token = randomToken();
	const expiresAt = new Date(Date.now() + 30 * DAY);
	db.insert(session)
		.values({ id: sha256(token), userId, expiresAt })
		.run();
	return { token, expiresAt };
}

export function validateSession(token: string) {
	const id = sha256(token);
	const row = db
		.select({ user, session })
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(eq(session.id, id))
		.get();
	if (!row) return null;
	if (row.session.expiresAt.getTime() <= Date.now() || row.user.bannedAt) {
		db.delete(session).where(eq(session.id, id)).run();
		return null;
	}
	let expiresAt = row.session.expiresAt;
	if (expiresAt.getTime() - Date.now() < 15 * DAY) {
		expiresAt = new Date(Date.now() + 30 * DAY);
		db.update(session).set({ expiresAt }).where(eq(session.id, id)).run();
	}
	return { user: row.user, expiresAt };
}

export function invalidateSession(token: string) {
	db.delete(session)
		.where(eq(session.id, sha256(token)))
		.run();
}

export function invalidateUserSessions(userId: number) {
	db.delete(session).where(eq(session.userId, userId)).run();
}

/** Secure cookies only over HTTPS, so a first run on http://host:3000 still works. */
export function setSessionCookie(cookies: Cookies, url: URL, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE, token, {
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		expires: expiresAt,
		path: '/'
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function startSession(cookies: Cookies, url: URL, userId: number) {
	const { token, expiresAt } = createSession(userId);
	setSessionCookie(cookies, url, token, expiresAt);
}

/* --------------------------------------------------------------- passwords */

const SCRYPT: ScryptOptions = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function scrypt(password: string, salt: Buffer, length: number) {
	return new Promise<Buffer>((resolve, reject) =>
		scryptCb(password.normalize('NFKC'), salt, length, SCRYPT, (err, key) =>
			err ? reject(err) : resolve(key)
		)
	);
}

export async function hashPassword(password: string) {
	const salt = randomBytes(16);
	const key = await scrypt(password, salt, 32);
	return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(stored: string | null, password: string) {
	if (!stored) return false;
	const [scheme, salt, key] = stored.split('$');
	if (scheme !== 'scrypt' || !salt || !key) return false;
	const expected = Buffer.from(key, 'base64url');
	const actual = await scrypt(password, Buffer.from(salt, 'base64url'), expected.length);
	return timingSafeEqual(expected, actual);
}

export function passwordProblem(password: string) {
	if (password.length < 10) return 'A password needs at least 10 characters.';
	if (password.length > 200) return 'A password is limited to 200 characters.';
	return null;
}

// A small brake on password guessing, per address and per account.
const attempts = new Map<string, { n: number; until: number }>();

export function throttled(key: string) {
	const a = attempts.get(key);
	return !!a && a.n >= 8 && a.until > Date.now();
}

export function recordFailure(key: string) {
	const a = attempts.get(key);
	const fresh = !a || a.until < Date.now();
	attempts.set(key, { n: fresh ? 1 : a!.n + 1, until: Date.now() + 15 * 60_000 });
	if (attempts.size > 10_000) attempts.clear();
}

export function clearFailures(key: string) {
	attempts.delete(key);
}

/* ----------------------------------------------------------------- invites */

export function createInvite(
	createdBy: User,
	opts: { role: User['role']; note: string; days: number; resetUserId?: number }
) {
	const token = randomToken(18);
	db.insert(invite)
		.values({
			tokenHash: sha256(token),
			createdBy: createdBy.id,
			role: opts.role,
			note: opts.note,
			expiresAt: new Date(Date.now() + opts.days * DAY),
			resetUserId: opts.resetUserId ?? null
		})
		.run();
	return token;
}

export function findInvite(token: string | undefined | null) {
	if (!token) return null;
	const row = db
		.select()
		.from(invite)
		.where(eq(invite.tokenHash, sha256(token)))
		.get();
	if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
	return row;
}

function useInvite(id: number, userId: number) {
	db.update(invite).set({ usedAt: new Date(), usedBy: userId }).where(eq(invite.id, id)).run();
}

export function openInvites() {
	return db
		.select()
		.from(invite)
		.where(and(isNull(invite.usedAt), gt(invite.expiresAt, new Date()), isNull(invite.resetUserId)))
		.all();
}

export function revokeInvite(id: number) {
	db.delete(invite).where(eq(invite.id, id)).run();
}

/* ------------------------------------------------------------------- users */

export interface ProviderProfile {
	provider: 'local' | 'oidc' | 'github' | 'gitlab' | 'dev';
	providerUserId: string;
	handle: string;
	name: string | null;
	email: string | null;
	createdAt: Date | null;
}

const listedAdmin = (p: ProviderProfile) =>
	MEMORIA_ADMINS.includes(`${p.provider}:${p.handle.toLowerCase()}`);

export function humanCount() {
	return db.select({ n: count() }).from(user).where(ne(user.provider, 'system')).get()!.n;
}

function freeHandle(base: string, provider: string) {
	const handle =
		base
			.toLowerCase()
			.replace(/[^a-z0-9-]/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 30) || 'member';
	const taken = (h: string) =>
		h === 'seed' ||
		h === 'example' ||
		!!db.select({ id: user.id }).from(user).where(eq(user.handle, h)).get();
	if (!taken(handle)) return handle;
	let candidate = `${handle}-${provider}`;
	for (let n = 2; taken(candidate); n++) candidate = `${handle}-${provider}-${n}`;
	return candidate;
}

/**
 * Finds or creates the account for an identity. New accounts follow the join
 * policy: on an invite-only instance they need a valid invitation.
 */
export function upsertUser(p: ProviderProfile, inviteToken?: string | null): User {
	const existing = db
		.select()
		.from(user)
		.where(and(eq(user.provider, p.provider), eq(user.providerUserId, p.providerUserId)))
		.get();

	if (existing) {
		if (existing.bannedAt) throw new AuthError('This account is suspended.');
		const patch: Partial<User> = {
			providerHandle: p.handle,
			name: p.name ?? existing.name,
			email: p.email ?? existing.email
		};
		if (listedAdmin(p) && existing.role !== 'admin') patch.role = 'admin';
		return db.update(user).set(patch).where(eq(user.id, existing.id)).returning().get();
	}

	const inv = findInvite(inviteToken);
	const usable = inv && !inv.resetUserId ? inv : null;
	const first = humanCount() === 0;
	if (!first && !listedAdmin(p) && getSettings().join === 'invite' && !usable) {
		throw new AuthError('This instance is invite-only. Ask an admin for an invitation link.');
	}

	const created = db
		.insert(user)
		.values({
			provider: p.provider,
			providerUserId: p.providerUserId,
			providerHandle: p.handle,
			handle: freeHandle(p.handle, p.provider),
			name: p.name,
			email: p.email,
			role: first || listedAdmin(p) ? 'admin' : (usable?.role ?? 'member'),
			providerCreatedAt: p.createdAt
		})
		.returning()
		.get();
	if (usable) useInvite(usable.id, created.id);
	return created;
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase();

export async function createLocalUser(opts: {
	handle: string;
	email: string;
	password: string;
	name?: string | null;
	inviteToken?: string | null;
	role?: User['role'];
}) {
	const email = normalizeEmail(opts.email);
	if (
		db
			.select({ id: user.id })
			.from(user)
			.where(and(eq(user.provider, 'local'), eq(user.providerUserId, email)))
			.get()
	) {
		throw new AuthError('An account already uses this email address. Sign in instead.');
	}
	if (db.select({ id: user.id }).from(user).where(eq(user.handle, opts.handle)).get()) {
		throw new AuthError('This handle is taken. Pick another one.');
	}
	const u = upsertUser(
		{
			provider: 'local',
			providerUserId: email,
			handle: opts.handle,
			name: opts.name ?? null,
			email,
			createdAt: null
		},
		opts.inviteToken
	);
	const patch: Partial<User> = { passwordHash: await hashPassword(opts.password) };
	if (opts.role) patch.role = opts.role;
	return db.update(user).set(patch).where(eq(user.id, u.id)).returning().get();
}

export async function localLogin(login: string, password: string) {
	const key = login.trim().toLowerCase();
	const u = db
		.select()
		.from(user)
		.where(and(eq(user.provider, 'local'), or(eq(user.providerUserId, key), eq(user.handle, key))))
		.get();
	const ok = await verifyPassword(u?.passwordHash ?? null, password);
	if (!u || !ok) return null;
	if (u.bannedAt) throw new AuthError('This account is suspended.');
	return u;
}

export async function resetPassword(token: string, password: string) {
	const inv = findInvite(token);
	if (!inv || !inv.resetUserId) throw new AuthError('This link has expired or was already used.');
	db.update(user)
		.set({ passwordHash: await hashPassword(password) })
		.where(eq(user.id, inv.resetUserId))
		.run();
	useInvite(inv.id, inv.resetUserId);
	invalidateUserSessions(inv.resetUserId);
	return db.select().from(user).where(eq(user.id, inv.resetUserId)).get()!;
}

/* -------------------------------------------------------------- API tokens */

export function createApiToken(userId: number, name: string) {
	const token = `mem_${randomToken(24)}`;
	db.insert(apiToken)
		.values({ userId, name, tokenHash: sha256(token) })
		.run();
	return token;
}

/** An account's tokens, newest first, without their secret. */
export function apiTokensOf(userId: number) {
	return db
		.select({
			id: apiToken.id,
			name: apiToken.name,
			createdAt: apiToken.createdAt,
			lastUsedAt: apiToken.lastUsedAt
		})
		.from(apiToken)
		.where(eq(apiToken.userId, userId))
		.orderBy(desc(apiToken.createdAt))
		.all();
}

export function revokeApiTokensOf(userId: number) {
	db.delete(apiToken).where(eq(apiToken.userId, userId)).run();
}

export function userForApiToken(token: string): User | null {
	const row = db
		.select({ user, id: apiToken.id })
		.from(apiToken)
		.innerJoin(user, eq(apiToken.userId, user.id))
		.where(eq(apiToken.tokenHash, sha256(token)))
		.get();
	if (!row || row.user.bannedAt) return null;
	db.update(apiToken)
		.set({ lastUsedAt: new Date() })
		.where(
			and(
				eq(apiToken.id, row.id),
				sql`coalesce(${apiToken.lastUsedAt}, 0) < ${Date.now() - 60_000}`
			)
		)
		.run();
	return row.user;
}

export function bearer(request: Request) {
	const header = request.headers.get('authorization') ?? '';
	const m = /^Bearer\s+(\S+)$/i.exec(header);
	return m ? m[1] : null;
}

/* ------------------------------------------------------------------- roles */

type Who = Pick<User, 'role' | 'bannedAt'> | null | undefined;

export const isAdmin = (u: Who) => !!u && !u.bannedAt && u.role === 'admin';

/** Reviewers vouch for recipes. Space owners and admins can too. */
export const isReviewer = (u: Who) =>
	!!u && !u.bannedAt && (u.role === 'reviewer' || u.role === 'admin');
