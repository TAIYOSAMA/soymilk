import { and, asc, count, desc, eq, gte, inArray, isNull, lt, ne, sql } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from './db';
import {
	DONT_KNOW,
	highlights,
	passages,
	questions,
	wordQuestions,
	type Passage
} from './db/schema';
import { generatePassage, glossWords, type GeneratedPassage } from './ai';

type GeneratedWord = GeneratedPassage['words'][number];
import { aloudSpans, findSentence, findWord, tokenize, wordAt } from '#lib/text.ts';
import { makeAudio, removeAudio } from './tts';
import { getNumberSetting } from './settings';
import { levelAfter } from '#lib/level.ts';
import { dayRange, toSqlUtc } from '#lib/day.ts';
import type {
	HighlightView,
	PassageView,
	Progress,
	QuestionView,
	WordQuestionView
} from '#lib/types.ts';

// ---------------------------------------------------------------- 進み具合

/**
 * 今日 (4 時区切り) 何本終えたか。数えるのは Next まで押した英文で、
 * どの日の分かは答え合わせした日時で決める (夜中に答え合わせして朝に Next を押しても前の日の分)
 */
export async function getProgress(now = new Date()): Promise<Progress> {
	const quota = await getNumberSetting('daily_quota');
	const { start, end } = dayRange(now, await getNumberSetting('day_start_hour'));
	const [{ n }] = await db
		.select({ n: count() })
		.from(passages)
		.where(
			and(
				eq(passages.status, 'done'),
				gte(passages.checkedAt, toSqlUtc(start)),
				lt(passages.checkedAt, toSqlUtc(end))
			)
		);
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
	if (!p) return null;
	ensureAudio(p);
	return toView(p);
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
		if (waiting) {
			ensureAudio(waiting);
			return toView(waiting);
		}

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

		const body = gen.paragraphs.join('\n\n');
		// 単語テストの単語が本文の何番目のトークンかを探す。見つからない単語と、同じ位置の重複は捨てる
		const words: (GeneratedWord & { position: number; sentence: string })[] = [];
		for (const w of gen.words) {
			const position = findWord(body, w.sentence, w.word);
			if (position === null || words.some((x) => x.position === position)) continue;
			words.push({ ...w, position, sentence: wordAt(body, position)?.sentence ?? w.sentence });
		}

		// 英文と問題は必ずセットで保存する (片方だけ残らないようにトランザクションにする)。
		// node:sqlite は同期的に動くドライバなので、トランザクションの中は await せず .get() / .run() で書く。
		const row = db.transaction((tx) => {
			const p = tx
				.insert(passages)
				.values({
					level,
					topic: gen.topic,
					title: gen.title,
					body,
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
						choiceNotes: q.notes,
						evidence: q.evidence
					}))
				)
				.run();
			if (words.length > 0) {
				tx.insert(wordQuestions)
					.values(
						words.map((w, i) => ({
							passageId: p.id,
							number: i + 1,
							position: w.position,
							surface: w.word,
							lemma: w.lemma,
							sentence: w.sentence,
							choices: w.choices,
							answer: w.answer
						}))
					)
					.run();
			}
			return p;
		});
		// 音読のお手本の音声を裏で作り始める (読んで問題を解いている間にできあがる)
		ensureAudio(row);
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

	// 読んでいる間は本番と同じく単語を選ばない (フェーズ2a-2)
	if (passage.status === 'reading') error(409, '答え合わせの前はタップできません');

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

/** わからなかった単語から外す (答え合わせのあと。押し間違いや、確認したかっただけの単語のため) */
export async function removeHighlight(passageId: number, position: number) {
	const passage = await getPassage(passageId);
	if (passage.status === 'reading') error(409, '答え合わせの前は外せません');
	await db
		.delete(highlights)
		.where(and(eq(highlights.passageId, passageId), eq(highlights.position, position)));
}

/**
 * 選んだ答えを保存する (答え合わせの前なら何度でも変えられる)。
 * kind が reading なら読解問題 (0〜3)、word なら単語テスト (0〜3、4 は「わからない」)。
 */
export async function answerQuestion(
	passageId: number,
	kind: 'reading' | 'word',
	number: number,
	choice: number
) {
	const passage = await getPassage(passageId);
	if (passage.status !== 'reading') error(409, '答え合わせのあとは変えられません');
	const table = kind === 'reading' ? questions : wordQuestions;
	const max = kind === 'reading' ? 3 : DONT_KNOW;
	if (choice < 0 || choice > max) error(400, `choice は 0〜${max}`);
	const updated = await db
		.update(table)
		.set({ chosen: choice })
		.where(and(eq(table.passageId, passageId), eq(table.number, number)))
		.returning({ id: table.id });
	if (updated.length === 0) error(404, `問題 ${number} がありません`);
}

/**
 * 答え合わせ: 単語テストで間違えた単語を「わからなかった単語」に入れ、英文を checked にして、
 * 裏で次の英文を作り始める
 */
export async function checkPassage(passageId: number) {
	const passage = await getPassage(passageId);
	if (passage.status !== 'reading') return; // 2回押されても大丈夫なように

	const qs = await db.select().from(questions).where(eq(questions.passageId, passageId));
	const ws = await db.select().from(wordQuestions).where(eq(wordQuestions.passageId, passageId));
	if ([...qs, ...ws].some((q) => q.chosen == null)) error(400, '全部の問題に答えてください');

	// 単語テストで間違えた・「わからない」を選んだ単語。意味は正解の選択肢を使う
	const missed = ws.filter((w) => w.chosen !== w.answer);
	if (missed.length > 0) {
		await db
			.insert(highlights)
			.values(
				missed.map((w) => ({
					passageId,
					position: w.position,
					surface: w.surface,
					lemma: w.lemma,
					meaningJa: w.choices[w.answer],
					sentence: w.sentence,
					source: 'word_test' as const
				}))
			)
			.onConflictDoNothing();
	}

	// フェーズ2a までに読みながらタップして、まだ意味を調べていない単語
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
	// 完了した英文の音声は消す (容量を増やさないため)
	await removeAudio(passageId);
}

// ---------------------------------------------------------------- 音読の音声

/** 音読する文 (AI が選んだ 5 文を本文の順に) */
function aloudOf(p: Passage) {
	return aloudSpans(p.body, p.aloudCandidates);
}

/** 音読の音声がまだ無ければ、裏で作り始める */
function ensureAudio(p: Passage) {
	if (p.status === 'done') return;
	makeAudio(
		p.id,
		aloudOf(p).map((s) => s.text)
	);
}

/** その英文の index 番目に音読する文。英文や番号が無ければ null */
export async function aloudText(passageId: number, index: number): Promise<string | null> {
	const [p] = await db.select().from(passages).where(eq(passages.id, passageId));
	return p ? (aloudOf(p)[index]?.text ?? null) : null;
}

/** 音声ファイルが無いと言われたとき用: 作り直しを頼む (サーバーを再起動して途中で止まったときなど) */
export async function requestAudio(passageId: number) {
	const [p] = await db.select().from(passages).where(eq(passages.id, passageId));
	if (p) ensureAudio(p);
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

	const ws = await db
		.select()
		.from(wordQuestions)
		.where(eq(wordQuestions.passageId, p.id))
		.orderBy(asc(wordQuestions.number));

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
						notes: q.choiceNotes,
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
		wordQuestions: ws.map((w): WordQuestionView => ({
			number: w.number,
			surface: w.surface,
			lemma: w.lemma,
			sentence: w.sentence,
			choices: w.choices,
			chosen: w.chosen,
			result: checked ? { answer: w.answer } : null
		})),
		score: checked ? qs.filter((q) => q.chosen === q.answer).length : null,
		// 音読する文 (答え合わせのあとに見せる)
		aloud: checked ? aloudOf(p).map(({ start, end }) => ({ start, end })) : []
	};
}
