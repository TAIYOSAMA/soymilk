/**
 * 「1日」の区切り。朝 4 時 (設定で変えられる) から次の日の 4 時までを 1 日とする。
 * 夜中の 1 時に読んだ分は前の日の分に数える。
 */

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** now を含む「1日」の始まりと終わり (どちらも Date) */
export function dayRange(now: Date, dayStartHour: number): { start: Date; end: Date } {
	// 日本時間で、区切りの時刻を 0 時とみなしたときの「日付」の 0 時を求める
	const shifted = now.getTime() + JST_OFFSET_MS - dayStartHour * HOUR_MS;
	const dayStartShifted = Math.floor(shifted / DAY_MS) * DAY_MS;
	const start = new Date(dayStartShifted - JST_OFFSET_MS + dayStartHour * HOUR_MS);
	return { start, end: new Date(start.getTime() + DAY_MS) };
}

/** SQLite の datetime('now') と同じ形式 ('YYYY-MM-DD HH:MM:SS', UTC) にする */
export function toSqlUtc(d: Date): string {
	return d.toISOString().slice(0, 19).replace('T', ' ');
}
