import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarWeeks, heatLevel, streaks } from '../activity.ts';

test('草の濃さはその日のノルマと比べて 4 段階 (ノルマ達成がいちばん濃い)', () => {
	assert.deepEqual(
		[0, 1, 2, 3, 4, 5, 8].map((n) => heatLevel(n, 5)),
		[0, 1, 2, 2, 3, 4, 4]
	);
	// ノルマが 10 本なら 5 本はまんなか
	assert.equal(heatLevel(5, 10), 2);
	// ノルマが 1 本なら 1 本で達成
	assert.equal(heatLevel(1, 1), 4);
});

test('連続日数: 今日まだ読んでいなくても昨日まで続いていれば途切れない', () => {
	const counts = new Map([
		['2026-12-18', 3],
		['2026-12-20', 5],
		['2026-12-21', 1],
		['2026-12-22', 4]
	]);
	assert.deepEqual(streaks(counts, '2026-12-23'), { current: 3, longest: 3 });
	assert.deepEqual(streaks(new Map([...counts, ['2026-12-23', 2]]), '2026-12-23'), {
		current: 4,
		longest: 4
	});
	// 昨日も読んでいなければ 0
	assert.equal(streaks(counts, '2026-12-24').current, 0);
	// 0 本の日は数えない
	assert.equal(streaks(new Map([['2026-12-22', 0]]), '2026-12-22').current, 0);
});

test('最長の連続日数は途中で途切れた分も見る', () => {
	const counts = new Map([
		['2026-11-01', 1],
		['2026-11-02', 1],
		['2026-11-03', 1],
		['2026-12-22', 1]
	]);
	assert.deepEqual(streaks(counts, '2026-12-22'), { current: 1, longest: 3 });
});

test('草のカレンダー: 53 週、日曜始まり、今日より後は空', () => {
	const weeks = calendarWeeks(new Map([['2026-12-21', 5]]), '2026-12-23', () => 5);
	assert.equal(weeks.length, 53);
	const last = weeks[52];
	assert.equal(last[0]?.date, '2026-12-20'); // 日曜
	assert.deepEqual(last[1], { date: '2026-12-21', count: 5, level: 4 });
	assert.equal(last[3]?.date, '2026-12-23'); // 今日
	assert.equal(last[4], null);
	assert.equal(weeks[0][0]?.date, '2025-12-21');
});
