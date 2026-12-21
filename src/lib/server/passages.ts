import { and, asc, count, desc, eq, gte, inArray, isNull, lt, ne, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from './db';
import { highlights, passages, questions, settings, type Passage } from './db/schema';
import { generatePassage, glossWords } from './ai';
import { findSentence, tokenize, wordAt } from '#lib/text.ts';
import { levelAfter } from '#lib/level.ts';
import { dayRange, toSqlUtc } from '#lib/day.ts';
import type { HighlightView, PassageView, Progress, QuestionView } from '#lib/types.ts';

// ---------------------------------------------------------------- 設定と進み具合

const DEFAULT_SETTINGS = { daily_quota: 5, day_start_hour: 4 };
type SettingKey = keyof typeof DEFAULT_SETTINGS;

async function getNumberSetting(key: SettingKey): Promise<number> {
	const [row] = await db.select().from(settings).where(eq(settings.key, key));
	const n = row ? Number(row.value) : NaN;
	return Number.isFinite(n) ? n : DEFAULT_SETTINGS[key];
}

/** 今日 (4 時区切り) 何本終えたか */
export async function getProgress(now = new Date()): Promise<Progress> {
	const quota = await getNumberSetting('daily_quota');
	const { start, end } = dayRange(now, await getNumberSetting('day_start_hour'));
	const [{ n }] = await db
		.select({ n: count() })
		.from(passages)
		.where(and(gte(passages.doneAt, toSqlUtc(start)), lt(passages.doneAt, toSqlUtc(end))));
	return { done: n, quota };
}

// ---------------------------------------------------------------- レベル

/** これまでの成績から、次に作る英文のレベルを求める (保存はしない) */
async function currentLevel(): Promise<number> {
	const rows = await db
		.select({
			score: sql<number>`sum(case when ${questions.chosen} = ${questions.answer} then 1 else 0 end)`
		})
		.from(passages)
		.innerJoin(questions, eq(questions.passageId, passages.id))
		.where(inArray(passages.status, ['checked', 'done']))
		.groupBy(passages.id)
		.orderBy(asc(passages.checkedAt), asc(passages.id));
	return levelAfter(rows.map((r) => Number(r.score)));
}

// ---------------------------------------------------------------- 今の英文と、次の英文の生成

/** 今の英文 = まだ Next を押していない英文のうち、いちばん古いもの */
export async function getCurrentPassage(): Promise<PassageView | null> {
	const [p] = await db
		.select()
		.from(passages)
		.where(ne(passages.status, 'done'))
		.orderBy(asc(passages.id))
		.limit(1);
	return p ? toView(p) : null;
}

// 生成が同時に2回走らないように、生成中の Promise を覚えておく
let generating: Promise<PassageView> | null = null;

/**
 * 次に読む英文 (status = reading) がなければ、今のレベルで作って保存する。
 * すでにあればそれを返す。
 */
export function generateNext(): Promise<PassageView> {
	generating ??= (async () => {
		const [waiting] = await db
			.select()
			.from(passages)
			.where(eq(passages.status, 'reading'))
			.orderBy(asc(passages.id))
			.limit(1);
		if (waiting) return toView(waiting);

		const level = await currentLevel();
		const recent = await db
			.select({ title: passages.title })
			.from(passages)
			.orderBy(desc(passages.id))
			.limit(30);
		const gen = await generatePassage(
			level,
			recent.map((r) => r.title)
		);

		// 英文と問題は必ずセットで保存する (片方だけ残らないようにトランザクションにする)。
		// node:sqlite は同期的に動くドライバなので、トランザクションの中は await せず .get() / .run() で書く。
		const row = db.transaction((tx) => {
			const p = tx
				.insert(passages)
				.values({
					level,
					topic: gen.topic,
					title: gen.title,
					body: gen.paragraphs.join('\n\n'),
					aloudCandidates: gen.aloud
				})
				.returning()
				.get();
			tx.insert(questions)
				.values(
					gen.questions.map((q, i) => ({
						passageId: p.id,
						number: i + 1,
						type: q.type,
						question: q.question,
						choices: q.choices,
						answer: q.answer,
						explanationJa: q.explanationJa,
						evidence: q.evidence
					}))
				)
				.run();
			return p;
		});
		return toView(row);
	})().finally(() => {
		generating = null;
	});
	return generating;
}

// ---------------------------------------------------------------- 読む・解く

/**
 * 単語のハイライトを付け外しする。
 * 答え合わせのあとは外せず、新しく付けた単語はその場で意味を調べて返す。
 */
export async function toggleHighlight(
	passageId: number,
	position: number
): Promise<{ highlighted: boolean; highlight?: HighlightView }> {
	const passage = await getPassage(passageId);
	const word = wordAt(passage.body, position);
	if (!word) error(400, `position ${position} は単語ではありません`);

	const where = and(eq(highlights.passageId, passageId), eq(highlights.position, position));
	const [existing] = await db.select().from(highlights).where(where);

	if (passage.status === 'reading') {
		if (existing) {
			await db.delete(highlights).where(eq(highlights.id, existing.id));
			return { highlighted: false };
		}
		await db.insert(highlights).values({ passageId, position, ...word });
		return { highlighted: true };
	}

	// 答え合わせのあと
	if (existing?.meaningJa) return { highlighted: true, highlight: toHighlightView(existing) };
	// 新しい単語か、答え合わせのときに意味を調べ損ねた単語
	const [item] = await glossWords(passage.body, [{ position, ...word }]);
	const gloss = { lemma: item?.lemma ?? null, meaningJa: item?.meaning_ja ?? null };
	const [row] = existing
		? await db.update(highlights).set(gloss).where(eq(highlights.id, existing.id)).returning()
		: await db
				.insert(highlights)
				.values({ passageId, position, ...word, ...gloss })
				.returning();
	return { highlighted: true, highlight: toHighlightView(row) };
}

/** 選んだ答えを保存する (答え合わせの前なら何度でも変えられる) */
export async function answerQuestion(passageId: number, number: number, choice: number) {
	const passage = await getPassage(passageId);
	if (passage.status !== 'reading') error(409, '答え合わせのあとは変えられません');
	if (choice < 0 || choice > 3) error(400, 'choice は 0〜3');
	const updated = await db
		.update(questions)
		.set({ chosen: choice })
		.where(and(eq(questions.passageId, passageId), eq(questions.number, number)))
		.returning({ id: questions.id });
	if (updated.length === 0) error(404, `問題 ${number} がありません`);
}

/** 答え合わせ: 単語の意味を調べて保存し、英文を checked にして、裏で次の英文を作り始める */
export async function checkPassage(passageId: number) {
	const passage = await getPassage(passageId);
	if (passage.status !== 'reading') return; // 2回押されても大丈夫なように

	const qs = await db.select().from(questions).where(eq(questions.passageId, passageId));
	if (qs.some((q) => q.chosen == null)) error(400, '全部の問題に答えてください');

	const pending = await db
		.select()
		.from(highlights)
		.where(and(eq(highlights.passageId, passageId), isNull(highlights.meaningJa)));
	if (pending.length > 0) {
		const items = await glossWords(passage.body, pending);
		for (const item of items) {
			const h = pending.find((p) => p.position === item.position);
			if (!h) continue; // 頼んでいない position が返ってきたら無視
			await db
				.update(highlights)
				.set({ lemma: item.lemma, meaningJa: item.meaning_ja })
				.where(eq(highlights.id, h.id));
		}
	}

	await db
		.update(passages)
		.set({ status: 'checked', checkedAt: toSqlUtc(new Date()) })
		.where(eq(passages.id, passageId));

	// 今の成績を反映したレベルで、次の英文を作り始める。
	// 単語の確認をしている間に出来上がるので、待たなくていい。
	generateNext().catch((e) => console.error('次の英文の生成に失敗しました', e));
}

/** Next: 英文を完了にする */
export async function finishPassage(passageId: number) {
	const passage = await getPassage(passageId);
	if (passage.status !== 'checked') error(409, '答え合わせがまだです');
	await db
		.update(passages)
		.set({ status: 'done', doneAt: toSqlUtc(new Date()) })
		.where(eq(passages.id, passageId));
}

// ---------------------------------------------------------------- 内部

async function getPassage(id: number): Promise<Passage> {
	const [p] = await db.select().from(passages).where(eq(passages.id, id));
	if (!p) error(404, `passage ${id} がありません`);
	return p;
}

function toHighlightView(h: typeof highlights.$inferSelect): HighlightView {
	return {
		position: h.position,
		surface: h.surface,
		lemma: h.lemma,
		meaningJa: h.meaningJa,
		sentence: h.sentence
	};
}

async function toView(p: Passage): Promise<PassageView> {
	const hs = await db
		.select()
		.from(highlights)
		.where(eq(highlights.passageId, p.id))
		.orderBy(asc(highlights.position));
	const qs = await db
		.select()
		.from(questions)
		.where(eq(questions.passageId, p.id))
		.orderBy(asc(questions.number));

	const checked = p.status !== 'reading';
	const questionViews: QuestionView[] = qs.map((q) => {
		const span = checked ? findSentence(p.body, q.evidence) : null;
		return {
			number: q.number,
			question: q.question,
			choices: q.choices,
			chosen: q.chosen,
			result: checked
				? {
						answer: q.answer,
						explanationJa: q.explanationJa,
						evidence: span ? { start: span.start, end: span.end } : null
					}
				: null
		};
	});

	return {
		id: p.id,
		title: p.title,
		topic: p.topic,
		status: checked ? 'checked' : 'reading',
		paragraphs: tokenize(p.body),
		highlights: hs.map(toHighlightView),
		questions: questionViews,
		score: checked ? qs.filter((q) => q.chosen === q.answer).length : null
	};
}
