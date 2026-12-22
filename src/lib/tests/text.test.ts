import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	findSentence,
	findWord,
	aloudSpans,
	sentenceSpans,
	splitAround,
	tokenize,
	wordAt
} from '../text.ts';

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

test('単語テストの単語の位置 (引用した文の中を優先し、大文字小文字は無視)', () => {
	const body2 = 'Tasks matter. They carry out tasks quickly.';
	const tokens = tokenize(body2).flat();
	const i = findWord(body2, 'They carry out tasks quickly.', 'tasks');
	assert.equal(tokens.find((t) => t.i === i)?.text, 'tasks');
	assert.ok(i !== null && i > 2); // 1文目の Tasks ではなく、2文目の tasks
	// 文が見つからなければ本文の最初の出現
	assert.equal(findWord(body2, 'No such sentence.', 'tasks'), 0);
	assert.equal(findWord(body2, 'They carry out tasks quickly.', 'banana'), null);
});

test('例文の中の単語を単語の切れ目で探す', () => {
	assert.deepEqual(splitAround('A plant needs an hour.', 'an'), ['A plant needs ', 'an', ' hour.']);
	assert.deepEqual(splitAround('No match here.', 'an'), ['No match here.', '', '']);
});

test('音読する文: AI が選んだ文を本文の文に合わせ、重複を除いて本文の順に並べる', () => {
	const body3 = 'One alpha. Two beta gamma. Three delta. Four epsilon.\n\nFive zeta.';
	assert.deepEqual(
		aloudSpans(body3, ['Five zeta.', 'Two  beta gamma.', 'Not in the text.', 'Five zeta.']).map(
			(s) => s.text
		),
		['Two beta gamma.', 'Five zeta.']
	);
	assert.equal(aloudSpans(body3, ['One alpha.', 'Two beta gamma.', 'Five zeta.'], 2).length, 2);
});
