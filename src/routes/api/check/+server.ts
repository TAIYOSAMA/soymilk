import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { checkPassage } from '#lib/server/passages.ts';
import type { RequestHandler } from './$types';

const Body = z.object({ passageId: z.number().int() });

export const POST: RequestHandler = async ({ request }) => {
	const parsed = Body.safeParse(await request.json());
	if (!parsed.success) error(400, 'passageId が必要です');
	const highlights = await checkPassage(parsed.data.passageId);
	return json({ highlights });
};
