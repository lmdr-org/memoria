#!/usr/bin/env node
// The few things that are done beside the running server, from its machine:
//
//   node cli.js backup [file]         a consistent copy, while Memoria runs
//   node cli.js restore <file>        put a copy back; stop Memoria first
//   node cli.js reset-link <account>  a new password for a handle or an email
//
// In the container: docker compose exec memoria node cli.js backup
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import Database from 'better-sqlite3';

const USAGE = `Usage:
  node cli.js backup [file]         copy the database while Memoria runs
  node cli.js restore <file>        put a copy back; stop Memoria first
  node cli.js reset-link <account>  print a link to choose a new password`;

const DB = resolve(process.env.DATABASE_URL || 'memoria.db');
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');

class Refusal extends Error {}

function open(file, options) {
	if (!existsSync(file))
		throw new Refusal(`There is no database at ${file}. DATABASE_URL says where it is.`);
	return new Database(file, options);
}

async function backup(to) {
	const file = resolve(to || join(dirname(DB), 'backups', `memoria-${stamp()}.db`));
	if (existsSync(file)) throw new Refusal(`${file} already exists.`);
	const db = open(DB, { readonly: true });
	mkdirSync(dirname(file), { recursive: true });
	await db.backup(file);
	db.close();
	console.log(`Copied to ${file}`);
}

function restore(from) {
	if (!from) throw new Refusal('Name the copy to put back.');
	const file = resolve(from);
	const copy = open(file, { readonly: true });
	const sound = copy.pragma('integrity_check', { simple: true }) === 'ok';
	const memoria = copy
		.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'revision'")
		.get();
	copy.close();
	if (!sound || !memoria) throw new Refusal(`${file} is not a sound Memoria database.`);
	if (existsSync(DB)) {
		// Fold the log into the file first, and refuse while a server still holds it.
		const now = new Database(DB, { timeout: 500 });
		try {
			now.pragma('locking_mode = EXCLUSIVE');
			now.pragma('wal_checkpoint(TRUNCATE)');
			now.exec('BEGIN EXCLUSIVE; COMMIT;');
		} catch {
			throw new Refusal('Memoria is still running on this database. Stop it first.');
		} finally {
			now.close();
		}
		const aside = `${DB}.before-${stamp()}`;
		renameSync(DB, aside);
		console.log(`The current database is kept as ${aside}`);
	}
	for (const tail of ['-wal', '-shm']) rmSync(DB + tail, { force: true });
	copyFileSync(file, DB);
	console.log(`Restored ${file}. Start Memoria again.`);
}

function resetLink(account) {
	if (!account) throw new Refusal('Name the account: its handle or its email.');
	const db = open(DB);
	const who = db
		.prepare('SELECT id, handle, provider FROM user WHERE handle = ? OR lower(email) = ?')
		.get(account.replace(/^@/, '').toLowerCase(), account.toLowerCase());
	if (!who) throw new Refusal(`No account “${account}”.`);
	if (who.provider !== 'local')
		throw new Refusal(`@${who.handle} signs in through ${who.provider}, not with a password.`);
	// The same one-day link an admin creates under Admin, People.
	const token = randomBytes(18).toString('base64url');
	db.prepare(
		'INSERT INTO invite (token_hash, note, role, created_by, expires_at, reset_user_id) VALUES (?, ?, ?, ?, ?, ?)'
	).run(
		createHash('sha256').update(token).digest('hex'),
		'Password reset from the command line',
		'member',
		who.id,
		Date.now() + 24 * 60 * 60 * 1000,
		who.id
	);
	db.close();
	console.log(`For @${who.handle}, once, within a day. Open it on your Memoria:\n/reset/${token}`);
}

const [command, argument] = process.argv.slice(2);
try {
	if (command === 'backup') await backup(argument);
	else if (command === 'restore') restore(argument);
	else if (command === 'reset-link') resetLink(argument);
	else {
		console.error(USAGE);
		process.exitCode = command ? 1 : 0;
	}
} catch (e) {
	if (!(e instanceof Refusal)) throw e;
	console.error(e.message);
	process.exitCode = 1;
}
