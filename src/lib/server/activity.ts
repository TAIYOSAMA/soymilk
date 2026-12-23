import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './db';
import { highlights, passages, questions, quotaChanges } from './db/schema';
import { getSettings } from './settings';
import { calendarWeeks, streaks } from '#lib/activity.ts';
import { dayEnd, dayKey, fromSqlUtc, toSqlUtc } from '#lib/day.ts';
import { DEFAULT_SETTINGS } from '#lib/settings.ts';
import type { ActivityView } from '#lib/types.ts';

const RECENT = 30;

export async function getActivity(now = new Date()): Promise<ActivityView> {
	const { dailyQuota, dayStartHour } = await getSettings();
	const today = dayKey(now, dayStartHour);

	// 日ごとの読み終えた本数。Next まで押した英文を、答え合わせした日で数える (上のバーと同じ)
	const done = await db
		.select({ checkedAt: passages.checkedAt })
		.from(passages)
		.where(eq(passages.status, 'done'));
	const counts = new Map<string, number>();
	for (const { checkedAt } of done) {
		const day = dayKey(fromSqlUtc(checkedAt!), dayStartHour);
		counts.set(day, (counts.get(day) ?? 0) + 1);
	}

	// その日のノルマ = その日の終わりの時点のノルマ。今日は今のノルマ。記録より前は初期値
	const changes = await db
		.select()
		.from(quotaChanges)
		.orderBy(asc(quotaChanges.changedAt), asc(quotaChanges.id));
	const quotaOn = (day: string) => {
		if (day === today) return dailyQuota;
		const end = toSqlUtc(dayEnd(day, dayStartHour));
		let quota = DEFAULT_SETTINGS.dailyQuota;
		for (const c of changes) {
			if (c.changedAt >= end) break;
			quota = c.dailyQuota;
		}
		return quota;
	};

	const [{ words }] = await db
		.select({ words: sql<number>`count(distinct lower(${highlights.lemma}))` })
		.from(highlights);

	// 直近 30 本の読解の点数とレベル (答え合わせした順)
	const recent = await db
		.select({
			checkedAt: passages.checkedAt,
			title: passages.title,
			level: passages.level,
			score: sql<number>`sum(case when ${questions.chosen} = ${questions.answer} then 1 else 0 end)`
		})
		.from(passages)
		.innerJoin(questions, eq(questions.passageId, passages.id))
		.where(inArray(passages.status, ['checked', 'done']))
		.groupBy(passages.id)
		.orderBy(desc(passages.checkedAt), desc(passages.id))
		.limit(RECENT);

	const { current, longest } = streaks(counts, today);
	return {
		currentStreak: current,
		longestStreak: longest,
		passages: done.length,
		words: Number(words),
		today,
		weeks: calendarWeeks(counts, today, quotaOn),
		recent: recent.reverse().map((r) => ({
			date: r.checkedAt ? dayKey(fromSqlUtc(r.checkedAt), dayStartHour) : today,
			title: r.title,
			level: r.level,
			score: Number(r.score)
		}))
	};
}
