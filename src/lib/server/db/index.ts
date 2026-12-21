import { drizzle } from 'drizzle-orm/node-sqlite';
import { migrate } from 'drizzle-orm/node-sqlite/migrator';
import { DatabaseSync } from 'node:sqlite';
import { DATABASE_URL } from '$app/env/private';
import { building } from '$app/env';

if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

const client = new DatabaseSync(DATABASE_URL);
// WAL: 読み書きが同時に来ても待たされにくくなる。外部キー制約は SQLite では明示的に有効化が必要。
client.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export const db = drizzle({ client });

// 起動時に未適用のマイグレーション (drizzle/ フォルダ) を当てる
if (!building) {
	migrate(db, { migrationsFolder: 'drizzle' });
}
