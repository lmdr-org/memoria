import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import Database from 'better-sqlite3';
import * as schema from './schema.ts';
import { DATABASE_URL, MEMORIA_DEMO, MEMORIA_DIR, MIGRATIONS_DIR } from '$app/env/private';

// In local mode the database is only an index of the files, rebuilt at start. The
// demonstration is filled at start too, and the specs get an empty one: neither
// touches a memoria.db that may be there.
const IN_MEMORY = !!MEMORIA_DIR || MEMORIA_DEMO || !!process.env.VITEST;
const client = new Database(IN_MEMORY ? ':memory:' : (DATABASE_URL ?? 'memoria.db'));
client.pragma('journal_mode = WAL');
client.pragma('foreign_keys = ON');
client.pragma('busy_timeout = 5000');

export const db = drizzle(client, { schema });
export type DB = typeof db;
export { client as sqlite };

export function runMigrations() {
	migrate(db, { migrationsFolder: MIGRATIONS_DIR });
}
