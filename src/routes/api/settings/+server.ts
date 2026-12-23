import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { saveSettings } from '#lib/server/settings.ts';
import { DAY_START_HOURS, QUOTA_MAX, QUOTA_MIN } from '#lib/settings.ts';
import type { RequestHandler } from './$types';

const Body = z.object({
	dailyQuota: z.number().int().min(QUOTA_MIN).max(QUOTA_MAX).optional(),
	dayStartHour: z
		.number()
		.int()
		.refine((h) => DAY_START_HOURS.includes(h))
		.optional()
});

export const POST: RequestHandler = async ({ request }) => {
	const parsed = Body.safeParse(await request.json());
	if (!parsed.success) error(400, 'ノルマは 1〜10、区切りの時刻は 0〜6 で指定してください');
	await saveSettings(parsed.data);
	return json({ ok: true });
};
