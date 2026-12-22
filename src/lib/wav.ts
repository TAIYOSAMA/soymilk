/**
 * 音声 (-1〜1 の小数の並び) を 16 ビットの WAV ファイルにする。
 * Kokoro が返すのは 32 ビット小数の音声で、そのままの WAV だと大きく、Safari で再生できないこともあるため。
 */
export function encodeWav16(samples: Float32Array, sampleRate: number): Uint8Array {
	const bytes = new Uint8Array(44 + samples.length * 2);
	const view = new DataView(bytes.buffer);
	const ascii = (at: number, s: string) =>
		[...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));

	ascii(0, 'RIFF');
	view.setUint32(4, 36 + samples.length * 2, true);
	ascii(8, 'WAVE');
	ascii(12, 'fmt ');
	view.setUint32(16, 16, true); // fmt チャンクの大きさ
	view.setUint16(20, 1, true); // PCM
	view.setUint16(22, 1, true); // モノラル
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true); // 1 秒あたりのバイト数
	view.setUint16(32, 2, true); // 1 サンプルのバイト数
	view.setUint16(34, 16, true); // ビット数
	ascii(36, 'data');
	view.setUint32(40, samples.length * 2, true);
	samples.forEach((x, i) => {
		const v = Math.max(-1, Math.min(1, x));
		view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
	});
	return bytes;
}
