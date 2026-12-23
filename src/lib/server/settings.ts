import { eq } from 'drizzle-orm';
import { db } from './db';
import { quotaChanges, settings } from './db/schema';
import { DEFAULT_SETTINGS } from '#lib/settings.ts';
import type { Settings } from '#lib/types.ts';

// アプリの設定 (どの端末でも同じ)。settings テーブルに key と value の組で保存する。
// まだ保存されていない設定は初期値を使う。

const DEFAULTS = {
	daily_quota: DEFAULT_SETTINGS.dailyQuota,
	day_start_hour: DEFAULT_SETTINGS.dayStartHour
};
type SettingKey = keyof typeof DEFAULTS;

export async function getNumberSetting(key: SettingKey): Promise<number> {
	const [row] = await db.select().from(settings).where(eq(settings.key, key));
	const n = row ? Number(row.value) : NaN;
	return Number.isFinite(n) ? n : DEFAULTS[key];
}

export async function getSettings(): Promise<Settings> {
	return {
		dailyQuota: await getNumberSetting('daily_quota'),
		dayStartHour: await getNumberSetting('day_start_hour')
	};
}

/** 渡された設定だけ保存する */
export async function saveSettings(changes: Partial<Settings>) {
	// ノルマを変えたら、いつ・何本に変えたかを記録する (草のカレンダーで過去の日の色を変えないため)
	if (
		changes.dailyQuota !== undefined &&
		changes.dailyQuota !== (await getNumberSetting('daily_quota'))
	) {
		await db.insert(quotaChanges).values({ dailyQuota: changes.dailyQuota });
	}
	const rows = [
		{ key: 'daily_quota', value: changes.dailyQuota },
		{ key: 'day_start_hour', value: changes.dayStartHour }
	].flatMap(({ key, value }) => (value === undefined ? [] : [{ key, value: String(value) }]));
	for (const row of rows) {
		await db
			.insert(settings)
			.values(row)
			.onConflictDoUpdate({ target: settings.key, set: { value: row.value } });
	}
}
