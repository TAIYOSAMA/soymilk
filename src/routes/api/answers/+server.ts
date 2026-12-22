import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { answerQuestion } from '#lib/server/passages.ts';
import type { RequestHandler } from './$types';

const Body = z.object({
	passageId: z.number().int(),
	/** reading: 読解問題 / word: 単語テスト */
	kind: z.enum(['reading', 'word']),
	number: z.number().int().min(1).max(5),
	choice: z.number().int().min(0).max(4)
});

export const POST: RequestHandler = async ({ request }) => {
	const parsed = Body.safeParse(await request.json());
	if (!parsed.success) error(400, 'passageId, kind, number, choice が必要です');
	const { passageId, kind, number, choice } = parsed.data;
	await answerQuestion(passageId, kind, number, choice);
	return json({ ok: true });
};
