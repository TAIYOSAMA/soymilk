/**
 * 音読のお手本の音声を Kokoro で作り、ファイルに保存する (フェーズ2b)。
 *
 * - 英文ごとに AUDIO_DIR/<英文の id>/<0〜4>-<文の印>.wav に置く。番号は aloudSpans() の順番。
 *   文の印は読む文から作る短いハッシュ。英文の id だけで名前を付けていたら、テスト用のデータベースで
 *   作った同じ id の音声が本番の英文で流れてしまったため (2026-12-23)。中身の違う文は別のファイルになる。
 * - Kokoro は別スレッドで動かす。同じスレッドだと、モデルの読み込みや音声づくりの間アプリ全体が止まり、画面が開かなくなるため。
 * - 作るのは 1 文ずつ順番に (CPU を使い切って、ほかの処理が遅くならないように)。
 * - Next で完了した英文の音声は消す。
 */
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { AUDIO_DIR, MODEL_CACHE_DIR } from '$app/env/private';
import { encodeWav16 } from '#lib/wav.ts';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
/** 声 (ユーザーが 4 つの声を聞き比べて選んだ) */
const VOICE = 'af_heart';

// ---------------------------------------------------------------- 別スレッドとのやりとり

type Reply =
	{ id: number; samples: Float32Array; sampleRate: number } | { id: number; error: string };

/**
 * 別スレッドで動かすコード。
 * 別のファイルにすると、本番用にビルドしたときにそのファイルが出力に含まれず動かないので、文字列で持つ。
 * kokoro-js などは、ほかのパッケージと同じく node_modules から読み込む (サーバーは node_modules のあるフォルダで起動する)。
 */
const WORKER_CODE = `
const { parentPort, workerData } = require('node:worker_threads');
// 文字列から動かすスレッドには __dirname などが「今のフォルダ」として入っている。
// kokoro-js は __dirname があるとそれを自分の場所だと思って声のファイルを探すので、消しておく
delete globalThis.__dirname;
delete globalThis.__filename;
(async () => {
	const { env } = await import('@huggingface/transformers');
	const { KokoroTTS } = await import('kokoro-js');
	env.cacheDir = workerData.cacheDir;
	// q8 (量子化版) より fp32 のほうが音がよく、試したパソコンではかえって 2 倍速かった
	const tts = await KokoroTTS.from_pretrained(workerData.model, { dtype: 'fp32', device: 'cpu' });
	parentPort.on('message', async ({ id, text, voice }) => {
		try {
			const audio = await tts.generate(text, { voice });
			// 音声のデータはコピーせずに渡す
			parentPort.postMessage({ id, samples: audio.audio, sampleRate: audio.sampling_rate }, [audio.audio.buffer]);
		} catch (e) {
			parentPort.postMessage({ id, error: String(e && e.message || e) });
		}
	});
})().catch((e) => {
	// モデルを読み込めなかった (ダウンロードできなかったなど) ときは、スレッドごと終わらせて呼び出し元に知らせる
	console.error('読み上げのモデルを読み込めませんでした', e);
	process.exit(1);
});
`;

// Kokoro を動かす別スレッド。最初に使うときに起動し、モデル (約 330MB) を 1 回だけ読み込む
let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, { resolve: (r: Reply) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
	if (worker) return worker;
	const w = new Worker(WORKER_CODE, {
		eval: true,
		// ダウンロードしたモデルの置き場所。node_modules の中 (初期値) は、デプロイ先で書き込めないことがあるので変える
		workerData: { cacheDir: path.resolve(MODEL_CACHE_DIR), model: MODEL }
	});
	w.on('message', (reply: Reply) => {
		pending.get(reply.id)?.resolve(reply);
		pending.delete(reply.id);
	});
	// スレッドが落ちたら (モデルをダウンロードできなかったなど)、待っている分を失敗にし、次に使うときに起動し直す
	const fail = (e: Error) => {
		for (const p of pending.values()) p.reject(e);
		pending.clear();
		worker = null;
	};
	w.on('error', fail);
	w.on('exit', (code) => fail(new Error(`読み上げのスレッドが終了しました (${code})`)));
	w.unref(); // このスレッドのせいでサーバーが終了できなくならないように
	worker = w;
	return w;
}

/** 1 文の音声を作る */
async function synthesize(text: string): Promise<Uint8Array> {
	const id = nextId++;
	const reply = await new Promise<Reply>((resolve, reject) => {
		pending.set(id, { resolve, reject });
		getWorker().postMessage({ id, text, voice: VOICE });
	});
	if ('error' in reply) throw new Error(reply.error);
	return encodeWav16(reply.samples, reply.sampleRate);
}

// ---------------------------------------------------------------- 音声ファイル

const fileOf = (passageId: number, index: number, text: string) => {
	const mark = createHash('sha256').update(text).digest('hex').slice(0, 12);
	return path.join(AUDIO_DIR, String(passageId), `${index}-${mark}.wav`);
};

const exists = (file: string) =>
	access(file).then(
		() => true,
		() => false
	);

// 順番待ちの列。作っている・待っている英文の id も覚えて、同じ英文を 2 回並べないようにする
let queue: Promise<void> = Promise.resolve();
const waiting = new Set<number>();

/** 英文の音読の文の音声を、まだ無いものだけ作る (裏で。終わるのを待たない) */
export function makeAudio(passageId: number, sentences: string[]) {
	if (waiting.has(passageId)) return;
	waiting.add(passageId);
	queue = queue
		.then(async () => {
			for (const [i, text] of sentences.entries()) {
				const file = fileOf(passageId, i, text);
				if (await exists(file)) continue;
				const wav = await synthesize(text);
				await mkdir(path.dirname(file), { recursive: true });
				// 書きかけのファイルを配信しないように、別の名前で書いてから名前を変える
				await writeFile(`${file}.tmp`, wav);
				await rename(`${file}.tmp`, file);
			}
		})
		.catch((e) => console.error(`音読の音声を作れませんでした (英文 ${passageId})`, e))
		.finally(() => waiting.delete(passageId));
}

/** 音声ファイルを読む。text はその番号で読む文。まだ無ければ null */
export async function readAudio(
	passageId: number,
	index: number,
	text: string
): Promise<Uint8Array | null> {
	try {
		return await readFile(fileOf(passageId, index, text));
	} catch {
		return null;
	}
}

/** 英文の音声を全部消す (Next で完了したとき) */
export async function removeAudio(passageId: number) {
	await rm(path.join(AUDIO_DIR, String(passageId)), { recursive: true, force: true });
}
