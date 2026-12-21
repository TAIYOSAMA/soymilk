import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { toggleHighlight } from '#lib/server/passages.ts';
import type { RequestHandler } from './$types';

const Body = z.object({ passageId: z.number().int(), position: z.number().int().min(0) });

export const POST: RequestHandler = async ({ request }) => {
	const parsed = Body.safeParse(await request.json());
	if (!parsed.success) error(400, 'passageId と position が必要です');
	const highlighted = await toggleHighlight(parsed.data.passageId, parsed.data.position);
	return json({ highlighted });
};
