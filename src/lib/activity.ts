/**
 * アクティビティ (フェーズ2c-2) の計算。DB を読まない部分だけをここに置いてテストする。
 * 日付はどれも「1日」の日付 ('YYYY-MM-DD'。区切りの時刻で数えたもの)。
 */
import { addDays, weekday } from './day.ts';
import type { ActivityDay } from './types.ts';

/**
 * 草の色の濃さ (0〜4)。その日のノルマと比べて決め、いちばん濃い 4 が「ノルマ達成」。
 * 例: ノルマ 5 本なら 1 本 → 1、2〜3 本 → 2、4 本 → 3、5 本以上 → 4
 */
export function heatLevel(count: number, quota: number): ActivityDay['level'] {
	if (count <= 0) return 0;
	if (count >= quota) return 4;
	return Math.min(3, Math.max(1, Math.ceil((3 * count) / quota))) as 1 | 2 | 3;
}

/**
 * 連続日数。1 本でも読んだ日を数える。
 * 今日まだ読んでいなくても、今日が終わるまでは途切れない (昨日から数える)
 */
export function streaks(counts: Map<string, number>, today: string) {
	let current = 0;
	let day = (counts.get(today) ?? 0) > 0 ? today : addDays(today, -1);
	while ((counts.get(day) ?? 0) > 0) {
		current++;
		day = addDays(day, -1);
	}

	let longest = 0;
	let run = 0;
	let prev = '';
	for (const d of [...counts.keys()].filter((d) => counts.get(d)! > 0).sort()) {
		run = prev && addDays(prev, 1) === d ? run + 1 : 1;
		longest = Math.max(longest, run);
		prev = d;
	}
	return { current, longest: Math.max(longest, current) };
}

/**
 * 草のカレンダー: 今日を含む週までの 53 週。週は日曜始まり (GitHub と同じ)。
 * weeks[週][曜日]。今日より後の日は null
 */
export function calendarWeeks(
	counts: Map<string, number>,
	today: string,
	quotaOn: (day: string) => number
): (ActivityDay | null)[][] {
	const lastSunday = addDays(today, -weekday(today));
	const first = addDays(lastSunday, -52 * 7);
	const weeks: (ActivityDay | null)[][] = [];
	for (let w = 0; w < 53; w++) {
		const week: (ActivityDay | null)[] = [];
		for (let i = 0; i < 7; i++) {
			const date = addDays(first, w * 7 + i);
			if (date > today) {
				week.push(null);
				continue;
			}
			const count = counts.get(date) ?? 0;
			week.push({ date, count, level: heatLevel(count, quotaOn(date)) });
		}
		weeks.push(week);
	}
	return weeks;
}
