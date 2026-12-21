import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * 日時は SQLite の datetime('now') と同じ 'YYYY-MM-DD HH:MM:SS' (UTC) の文字列で持つ。
 * 形式をそろえておけば、文字列のまま大小比較できる。
 */
const now = sql`(datetime('now'))`;

/** 英文 */
export const passages = sqliteTable(
	'passages',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		createdAt: text('created_at').notNull().default(now),
		/** 作ったときのレベル (1〜10) */
		level: integer('level').notNull(),
		topic: text('topic').notNull(),
		title: text('title').notNull(),
		/** 本文。段落は空行 ("\n\n") で区切る。 */
		body: text('body').notNull(),
		/** AI が選んだ音読向きの文 (JSON の文字列配列)。フェーズ2bで使う */
		aloudCandidates: text('aloud_candidates', { mode: 'json' }).$type<string[]>().notNull(),
		/** reading: 読んでいる / checked: 答え合わせ済み / done: Next を押して完了 */
		status: text('status', { enum: ['reading', 'checked', 'done'] })
			.notNull()
			.default('reading'),
		checkedAt: text('checked_at'),
		doneAt: text('done_at')
	},
	(t) => [index('passages_status').on(t.status), index('passages_done_at').on(t.doneAt)]
);

/** 読解問題。1つの英文に 5 問 */
export const questions = sqliteTable(
	'questions',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		passageId: integer('passage_id')
			.notNull()
			.references(() => passages.id, { onDelete: 'cascade' }),
		/** 1〜5 */
		number: integer('number').notNull(),
		type: text('type', {
			enum: ['factual', 'negative', 'inference', 'vocabulary', 'rhetorical']
		}).notNull(),
		question: text('question').notNull(),
		/** 選択肢 4 つ (JSON)。いつもまとめて読み書きするので別テーブルにしない */
		choices: text('choices', { mode: 'json' }).$type<string[]>().notNull(),
		/** 正解の番号 (0〜3) */
		answer: integer('answer').notNull(),
		explanationJa: text('explanation_ja').notNull(),
		/** 本文の根拠の文 (本文からそのまま抜き出したもの) */
		evidence: text('evidence').notNull(),
		/** 選んだ番号 (0〜3)。未回答なら null */
		chosen: integer('chosen')
	},
	(t) => [uniqueIndex('questions_passage_number').on(t.passageId, t.number)]
);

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
		createdAt: text('created_at').notNull().default(now)
	},
	(t) => [
		uniqueIndex('highlights_passage_position').on(t.passageId, t.position),
		index('highlights_lemma').on(t.lemma)
	]
);

/** アプリの設定 (どの端末でも同じ)。行がなければコードの初期値を使う */
export const settings = sqliteTable('settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull()
});

export type Passage = typeof passages.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type Highlight = typeof highlights.$inferSelect;
