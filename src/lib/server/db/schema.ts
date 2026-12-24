import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import type { ChoiceNote } from '#lib/traps.ts';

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
			enum: [
				'main_idea',
				'factual',
				'negative',
				'inference',
				'vocabulary',
				'rhetorical',
				'organization'
			]
		}).notNull(),
		question: text('question').notNull(),
		/** 選択肢 4 つ (JSON)。いつもまとめて読み書きするので別テーブルにしない */
		choices: text('choices', { mode: 'json' }).$type<string[]>().notNull(),
		/** 正解の番号 (0〜3) */
		answer: integer('answer').notNull(),
		explanationJa: text('explanation_ja').notNull(),
		/**
		 * 選択肢ごとの説明と罠 (JSON、choices と同じ順)。答え合わせで選択肢の下に出す。
		 * 2026-12-23 より前に作った問題にはないので null
		 */
		choiceNotes: text('choice_notes', { mode: 'json' }).$type<ChoiceNote[]>(),
		/** 本文の根拠の文 (本文からそのまま抜き出したもの) */
		evidence: text('evidence').notNull(),
		/** 選んだ番号 (0〜3)。未回答なら null */
		chosen: integer('chosen')
	},
	(t) => [uniqueIndex('questions_passage_number').on(t.passageId, t.number)]
);

/**
 * 単語テスト。1つの英文に 5 問。AI が本文から選んだ単語の「この文での意味」を 4 択で聞く。
 * 読解問題とは問題の形も使い道も違うので、questions とは別のテーブルにする。
 */
export const wordQuestions = sqliteTable(
	'word_questions',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		passageId: integer('passage_id')
			.notNull()
			.references(() => passages.id, { onDelete: 'cascade' }),
		/** 1〜5 */
		number: integer('number').notNull(),
		/** 本文を区切ったときの何番目のトークンか */
		position: integer('position').notNull(),
		/** 本文での形 (例: ran) */
		surface: text('surface').notNull(),
		/** 原形 (例: run) */
		lemma: text('lemma').notNull(),
		/** その単語を含む1文 */
		sentence: text('sentence').notNull(),
		/** 日本語の選択肢 4 つ (JSON) */
		choices: text('choices', { mode: 'json' }).$type<string[]>().notNull(),
		/** 正解の番号 (0〜3) */
		answer: integer('answer').notNull(),
		/** 選んだ番号 (0〜3、4 は「わからない」)。未回答なら null */
		chosen: integer('chosen')
	},
	(t) => [uniqueIndex('word_questions_passage_number').on(t.passageId, t.number)]
);

/** 単語テストの「わからない」の番号 */
export const DONT_KNOW = 4;

/**
 * わからなかった単語。「ある英文の中で、ある単語に1回出会った」ことを表す。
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
		/** 原形 (例: run) */
		lemma: text('lemma'),
		/** この文脈での日本語の意味 */
		meaningJa: text('meaning_ja'),
		/** その単語を含む1文 (Anki の例文用) */
		sentence: text('sentence').notNull(),
		/** word_test: 単語テストで間違えた / tap: タップした (答え合わせのあと。フェーズ2a までは読みながら) */
		source: text('source', { enum: ['word_test', 'tap'] })
			.notNull()
			.default('tap'),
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

/**
 * 1日のノルマを変えた記録。草のカレンダーで、過去の日をその日のノルマで塗るために使う
 * (今の値は settings にある。こちらは「いつ・何本に変えたか」の履歴)
 */
export const quotaChanges = sqliteTable('quota_changes', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	changedAt: text('changed_at').notNull().default(now),
	dailyQuota: integer('daily_quota').notNull()
});

export type Passage = typeof passages.$inferSelect;
export type Question = typeof questions.$inferSelect;
export type WordQuestion = typeof wordQuestions.$inferSelect;
export type Highlight = typeof highlights.$inferSelect;
