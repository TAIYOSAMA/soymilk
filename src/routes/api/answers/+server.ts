import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { answerQuestion } from '#lib/server/passages.ts';
import type { RequestHandler } from './$types';

const Body = z.object({
	passageId: z.number().int(),
	number: z.number().int().min(1).max(5),
	choice: z.number().int().min(0).max(3)
});

export const POST: RequestHandler = async ({ request }) => {
	const parsed = Body.safeParse(await request.json());
	if (!parsed.success) error(400, 'passageId, number, choice が必要です');
	await answerQuestion(parsed.data.passageId, parsed.data.number, parsed.data.choice);
	return json({ ok: true });
};
