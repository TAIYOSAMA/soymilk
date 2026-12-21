import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/** 英文。1日1本。 */
export const passages = sqliteTable('passages', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	/** 日本時間の日付 (YYYY-MM-DD)。1日1本なので一意。 */
	date: text('date').notNull().unique(),
	level: text('level').notNull(),
	topic: text('topic').notNull(),
	title: text('title').notNull(),
	/** 本文。段落は空行 ("\n\n") で区切る。 */
	body: text('body').notNull(),
	status: text('status', { enum: ['unread', 'checked'] })
		.notNull()
		.default('unread'),
	createdAt: text('created_at')
		.notNull()
		.default(sql`(datetime('now'))`)
});

/**
 * タップした単語。「ある英文の中で、ある単語に1回出会った」ことを表す。
 * 意味は文脈ごとに違うので、meaning_ja は単語ごとではなくここに持たせる。
 */
export const highlights = sqliteTable(
	'highlights',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		passageId: integer('passage_id')
			.notNull()
			.references(() => passages.id, { onDelete: 'cascade' }),
		/** 本文を区切ったときの何番目のトークンか */
		position: integer('position').notNull(),
		/** 本文での形 (例: ran) */
		surface: text('surface').notNull(),
		/** 原形 (例: run)。答え合わせで埋まる */
		lemma: text('lemma'),
		/** この文脈での日本語の意味。答え合わせで埋まる */
		meaningJa: text('meaning_ja'),
		/** その単語を含む1文 (Anki の例文用) */
		sentence: text('sentence').notNull(),
		createdAt: text('created_at')
			.notNull()
			.default(sql`(datetime('now'))`)
	},
	(t) => [
		uniqueIndex('highlights_passage_position').on(t.passageId, t.position),
		index('highlights_lemma').on(t.lemma)
	]
);

export type Passage = typeof passages.$inferSelect;
export type Highlight = typeof highlights.$inferSelect;
