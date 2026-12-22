import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav16 } from '../wav.ts';

test('16 ビットの WAV にする (ヘッダーと、範囲外の値の切り詰め)', () => {
	const wav = encodeWav16(new Float32Array([0, 1, -1, 2]), 24000);
	const view = new DataView(wav.buffer);
	assert.equal(new TextDecoder().decode(wav.slice(0, 4)), 'RIFF');
	assert.equal(new TextDecoder().decode(wav.slice(8, 12)), 'WAVE');
	assert.equal(view.getUint32(24, true), 24000);
	assert.equal(view.getUint16(34, true), 16);
	assert.equal(view.getUint32(40, true), 8);
	assert.equal(wav.length, 44 + 8);
	assert.deepEqual(
		[0, 1, 2, 3].map((i) => view.getInt16(44 + i * 2, true)),
		[0, 32767, -32768, 32767]
	);
});
