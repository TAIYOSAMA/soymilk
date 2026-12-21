import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { db } from './db';
import { highlights, passages, type Passage } from './db/schema';
import { generatePassage, glossWords, LEVEL } from './ai';
import { error } from '@sveltejs/kit';
import { tokenize, wordAt } from '#lib/text.ts';
import type { HighlightView, PassageView } from '#lib/types.ts';

/** 日本時間の今日 (YYYY-MM-DD) */
export function todayJst(): string {
	// sv-SE ロケールは日付を YYYY-MM-DD で出す
	return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}

export async function findPassageByDate(date: string): Promise<PassageView | null> {
	const [p] = await db.select().from(passages).where(eq(passages.date, date));
	return p ? toView(p) : null;
}

// 同じ日の生成が同時に2回走らないように、生成中の Promise を覚えておく
const inflight = new Map<string, Promise<PassageView>>();

/** その日の英文がなければ Claude に作らせて保存する */
export function createPassageFor(date: string): Promise<PassageView> {
	let p = inflight.get(date);
	if (!p) {
		p = (async () => {
			const existing = await findPassageByDate(date);
			if (existing) return existing;

			const recent = await db
				.select({ title: passages.title })
				.from(passages)
				.orderBy(desc(passages.date))
				.limit(14);
			const gen = await generatePassage(recent.map((r) => r.title));

			const [row] = await db
				.insert(passages)
				.values({
					date,
					level: LEVEL,
					topic: gen.topic,
					title: gen.title,
					body: gen.paragraphs.map((s) => s.trim()).join('\n\n')
				})
				.returning();
			return toView(row);
		})().finally(() => inflight.delete(date));
		inflight.set(date, p);
	}
	return p;
}

/** 単語のハイライトを付け外しする。付いた状態になったら true */
export async function toggleHighlight(passageId: number, position: number): Promise<boolean> {
	const passage = await getPassage(passageId);
	const word = wordAt(passage.body, position);
	if (!word) error(400, `position ${position} は単語ではありません`);

	const where = and(eq(highlights.passageId, passageId), eq(highlights.position, position));
	const [existing] = await db.select({ id: highlights.id }).from(highlights).where(where);
	if (existing) {
		await db.delete(highlights).where(eq(highlights.id, existing.id));
		return false;
	}
	await db.insert(highlights).values({ passageId, position, ...word });
	return true;
}

/** 答え合わせ: まだ意味がない単語だけ Claude に聞いて保存し、全部の結果を返す */
export async function checkPassage(passageId: number): Promise<HighlightView[]> {
	const passage = await getPassage(passageId);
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
	await db.update(passages).set({ status: 'checked' }).where(eq(passages.id, passageId));
	return listHighlights(passageId);
}

async function getPassage(id: number): Promise<Passage> {
	const [p] = await db.select().from(passages).where(eq(passages.id, id));
	if (!p) error(404, `passage ${id} がありません`);
	return p;
}

function listHighlights(passageId: number): Promise<HighlightView[]> {
	return db
		.select({
			position: highlights.position,
			surface: highlights.surface,
			lemma: highlights.lemma,
			meaningJa: highlights.meaningJa,
			sentence: highlights.sentence
		})
		.from(highlights)
		.where(eq(highlights.passageId, passageId))
		.orderBy(asc(highlights.position));
}

async function toView(p: Passage): Promise<PassageView> {
	return {
		id: p.id,
		date: p.date,
		title: p.title,
		topic: p.topic,
		status: p.status,
		paragraphs: tokenize(p.body),
		highlights: await listHighlights(p.id)
	};
}
