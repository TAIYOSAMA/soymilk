import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayEnd, dayKey, dayRange, fromSqlUtc, toSqlUtc, weekday } from '../day.ts';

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

test('「1日」の日付: 夜中の1時は前の日、4時からはその日', () => {
	assert.equal(dayKey(jst('2026-12-22T01:00:00'), 4), '2026-12-21');
	assert.equal(dayKey(jst('2026-12-22T04:00:00'), 4), '2026-12-22');
	assert.equal(dayKey(jst('2026-12-22T23:59:00'), 4), '2026-12-22');
	assert.equal(dayKey(jst('2026-12-22T00:30:00'), 0), '2026-12-22');
});

test('「1日」の終わりは次の日の区切りの時刻', () => {
	assert.equal(toSqlUtc(dayEnd('2026-12-21', 4)), '2026-12-21 19:00:00'); // = 12/22 04:00 JST
	assert.equal(dayKey(fromSqlUtc('2026-12-21 18:59:59'), 4), '2026-12-21');
	assert.equal(dayKey(fromSqlUtc('2026-12-21 19:00:00'), 4), '2026-12-22');
});

test('日付をずらす・曜日', () => {
	assert.equal(addDays('2026-12-31', 1), '2027-01-01');
	assert.equal(addDays('2026-03-01', -1), '2026-02-28');
	assert.equal(weekday('2026-12-20'), 0); // 日曜
	assert.equal(weekday('2026-12-23'), 3);
});
