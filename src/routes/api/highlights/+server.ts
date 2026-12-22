import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { removeHighlight, toggleHighlight } from '#lib/server/passages.ts';
import type { RequestHandler } from './$types';

const Body = z.object({ passageId: z.number().int(), position: z.number().int().min(0) });

async function parse(request: Request) {
	const parsed = Body.safeParse(await request.json());
	if (!parsed.success) error(400, 'passageId と position が必要です');
	return parsed.data;
}

/** 単語の意味を調べて、わからなかった単語に足す (答え合わせのあと) */
export const POST: RequestHandler = async ({ request }) => {
	const { passageId, position } = await parse(request);
	return json(await toggleHighlight(passageId, position));
};

/** わからなかった単語から外す (吹き出しの ×) */
export const DELETE: RequestHandler = async ({ request }) => {
	const { passageId, position } = await parse(request);
	await removeHighlight(passageId, position);
	return json({ ok: true });
};
