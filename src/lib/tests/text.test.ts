import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSentence, sentenceSpans, tokenize, wordAt } from '../text.ts';

const body = "Bees don't sleep much. They carry out tasks quickly.\n\nSecond paragraph here.";

test('文ごとのトークン範囲 (後ろの空白は含めず、句点は含める)', () => {
	const spans = sentenceSpans(body);
	assert.deepEqual(
		spans.map((s) => s.text),
		["Bees don't sleep much.", 'They carry out tasks quickly.', 'Second paragraph here.']
	);
	const tokens = tokenize(body).flat();
	const first = spans[0];
	assert.equal(tokens[first.start].text, 'Bees');
	assert.equal(tokens[first.end].text, '.');
});

test('単語とそれを含む文', () => {
	assert.deepEqual(wordAt(body, 2), { surface: "don't", sentence: "Bees don't sleep much." });
	assert.equal(wordAt(body, 1), null); // 空白
});

test('引用符や空白が違っても根拠の文を見つける', () => {
	const span = findSentence(body, 'Bees don’t  sleep much.');
	assert.equal(span?.text, "Bees don't sleep much.");
	assert.equal(findSentence(body, 'Something else entirely.'), null);
});
