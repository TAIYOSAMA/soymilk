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

// ---- 「1日」を 'YYYY-MM-DD' の文字列 (日付) で扱う。草のカレンダー用

/** at を含む「1日」の日付。夜中の 1 時 (区切りが 4 時なら) は前の日の日付になる */
export function dayKey(at: Date, dayStartHour: number): string {
	const { start } = dayRange(at, dayStartHour);
	return new Date(start.getTime() + JST_OFFSET_MS - dayStartHour * HOUR_MS)
		.toISOString()
		.slice(0, 10);
}

/** SQLite の 'YYYY-MM-DD HH:MM:SS' (UTC) を Date にする */
export function fromSqlUtc(s: string): Date {
	return new Date(s.replace(' ', 'T') + 'Z');
}

/** その日付の「1日」の終わり (次の日の区切りの時刻) */
export function dayEnd(key: string, dayStartHour: number): Date {
	return new Date(Date.parse(key + 'T00:00:00Z') - JST_OFFSET_MS + dayStartHour * HOUR_MS + DAY_MS);
}

/** 日付を n 日ずらす */
export function addDays(key: string, n: number): string {
	return new Date(Date.parse(key + 'T00:00:00Z') + n * DAY_MS).toISOString().slice(0, 10);
}

/** 曜日 (0 = 日曜) */
export function weekday(key: string): number {
	return new Date(key + 'T00:00:00Z').getUTCDay();
}
