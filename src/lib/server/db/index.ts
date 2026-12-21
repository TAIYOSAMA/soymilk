import { drizzle } from 'drizzle-orm/node-sqlite';
import { migrate } from 'drizzle-orm/node-sqlite/migrator';
import { DatabaseSync } from 'node:sqlite';
import { DATABASE_URL } from '$app/env/private';
import { building } from '$app/env';

if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

const client = new DatabaseSync(DATABASE_URL);
// WAL: 読み書きが同時に来ても待たされにくくなる
client.exec('PRAGMA journal_mode = WAL;');

export const db = drizzle({ client });

if (!building) {
	// 起動時に未適用のマイグレーション (drizzle/ フォルダ) を当てる。
	// テーブルを作り直すマイグレーションで、外部キーの ON DELETE CASCADE が働いて
	// 子テーブル (highlights など) の行が消えないよう、適用中は外部キー制約を切っておく。
	client.exec('PRAGMA foreign_keys = OFF;');
	migrate(db, { migrationsFolder: 'drizzle' });
	const broken = client.prepare('PRAGMA foreign_key_check;').all();
	if (broken.length > 0)
		throw new Error(`外部キーの整合性が壊れています: ${JSON.stringify(broken)}`);
}
// SQLite では外部キー制約を明示的に有効にする必要がある
client.exec('PRAGMA foreign_keys = ON;');
