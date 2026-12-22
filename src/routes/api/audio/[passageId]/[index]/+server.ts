import { error } from '@sveltejs/kit';
import { requestAudio } from '#lib/server/passages.ts';
import { readAudio } from '#lib/server/tts.ts';
import type { RequestHandler } from './$types';

/** 音読のお手本の音声 (WAV)。まだできていなければ 404 を返し、作るように頼んでおく */
export const GET: RequestHandler = async ({ params }) => {
	const passageId = Number(params.passageId);
	const index = Number(params.index);
	if (!Number.isInteger(passageId) || !Number.isInteger(index) || index < 0 || index > 4) {
		error(400, '英文の id と、0〜4 の番号が必要です');
	}
	const wav = await readAudio(passageId, index);
	if (!wav) {
		await requestAudio(passageId);
		error(404, 'まだできていません');
	}
	return new Response(new Blob([wav as Uint8Array<ArrayBuffer>]), {
		headers: {
			'content-type': 'audio/wav',
			// 同じ英文の同じ番号の音声は変わらないので、ブラウザに覚えておいてもらう
			'cache-control': 'private, max-age=86400'
		}
	});
};
