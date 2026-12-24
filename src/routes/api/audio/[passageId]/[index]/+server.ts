import { createHash } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { aloudText, requestAudio } from '#lib/server/passages.ts';
import { readAudio } from '#lib/server/tts.ts';
import type { RequestHandler } from './$types';

/** 音読のお手本の音声 (WAV)。まだできていなければ 404 を返し、作るように頼んでおく */
export const GET: RequestHandler = async ({ params, request }) => {
	const passageId = Number(params.passageId);
	const index = Number(params.index);
	if (!Number.isInteger(passageId) || !Number.isInteger(index) || index < 0 || index > 4) {
		error(400, '英文の id と、0〜4 の番号が必要です');
	}
	const text = await aloudText(passageId, index);
	if (text === null) error(404, '英文が見つかりません');
	const etag = `"${createHash('sha256').update(text).digest('hex').slice(0, 12)}"`;
	if (request.headers.get('if-none-match') === etag) {
		return new Response(null, { status: 304, headers: { etag } });
	}
	const wav = await readAudio(passageId, index, text);
	if (!wav) {
		await requestAudio(passageId);
		error(404, 'まだできていません');
	}
	return new Response(new Blob([wav as Uint8Array<ArrayBuffer>]), {
		headers: {
			'content-type': 'audio/wav',
			// 文が同じなら音声も同じ。文が変わったときのため、ブラウザには覚えさせず毎回確かめる
			'cache-control': 'private, no-cache',
			etag
		}
	});
};
