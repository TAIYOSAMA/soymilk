import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayRange, toSqlUtc } from '../day.ts';

// 日本時間 = UTC + 9 時間
const jst = (s: string) => new Date(s + '+09:00');

test('日本時間の昼は、その日の4時から次の日の4時まで', () => {
	const { start, end } = dayRange(jst('2026-12-21T13:00:00'), 4);
	assert.equal(toSqlUtc(start), '2026-12-20 19:00:00'); // = 12/21 04:00 JST
	assert.equal(toSqlUtc(end), '2026-12-21 19:00:00');
});

test('夜中の1時は前の日の分', () => {
	const { start } = dayRange(jst('2026-12-22T01:00:00'), 4);
	assert.equal(toSqlUtc(start), '2026-12-20 19:00:00');
});

test('ちょうど4時からは新しい日', () => {
	const { start } = dayRange(jst('2026-12-22T04:00:00'), 4);
	assert.equal(toSqlUtc(start), '2026-12-21 19:00:00');
});

test('区切りが0時なら普通の日付どおり', () => {
	const { start } = dayRange(jst('2026-12-22T00:30:00'), 0);
	assert.equal(toSqlUtc(start), '2026-12-21 15:00:00');
});
