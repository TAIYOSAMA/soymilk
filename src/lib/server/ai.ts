import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { ANTHROPIC_API_KEY } from '$app/env/private';
import { LEVELS } from '#lib/level.ts';

/**
 * 使うモデル。質が物足りなければ 'claude-sonnet-5-5' や 'claude-opus-5-5' に変える。
 * (Opus / Sonnet 5.5 にするなら、断られたときに別モデルへ回す `fallbacks` も足すとよい)
 */
const MODEL = 'claude-haiku-5-5';

// apiKey が undefined なら、SDK が環境変数 ANTHROPIC_API_KEY や `ant auth login` の情報を探す
const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

/** Structured Outputs で呼び出し、Zod スキーマどおりの JSON を受け取る共通処理 */
async function ask<T extends z.ZodType>(opts: {
	schema: T;
	system: string;
	prompt: string;
	effort: 'low' | 'medium' | 'high';
}): Promise<z.infer<T>> {
	const res = await client.messages.parse({
		model: MODEL,
		max_tokens: 16000,
		output_config: { effort: opts.effort, format: zodOutputFormat(opts.schema) },
		system: opts.system,
		messages: [{ role: 'user', content: opts.prompt }]
	});
	if (res.stop_reason === 'refusal') {
		throw new Error(`Claude が回答を断りました: ${res.stop_details?.explanation ?? ''}`);
	}
	if (res.stop_reason === 'max_tokens') {
		throw new Error('出力が長すぎて途中で切れました');
	}
	if (res.parsed_output == null) {
		throw new Error('Claude の出力を JSON として読めませんでした');
	}
	return res.parsed_output;
}

// ---------------------------------------------------------------- 英文と問題の生成

const QUESTION_TYPES = ['factual', 'negative', 'inference', 'vocabulary', 'rhetorical'] as const;

const PassageSchema = z.object({
	title: z.string(),
	topic: z.string().describe('話題を表す短い英語ラベル (例: "marine biology")'),
	paragraphs: z.array(z.string()).describe('本文の段落。3〜4段落'),
	questions: z
		.array(
			z.object({
				type: z.enum(QUESTION_TYPES),
				question: z.string(),
				choices: z.array(z.string()).describe('選択肢ちょうど4つ'),
				answer: z.number().int().describe('正解の選択肢の番号 (0〜3)'),
				explanation_ja: z.string().describe('なぜそれが正解か、日本語で2〜3文'),
				evidence: z
					.string()
					.describe('根拠になる本文の1文を、本文からそのまま一字一句コピーしたもの')
			})
		)
		.describe('読解問題ちょうど5問'),
	words: z
		.array(
			z.object({
				word: z.string().describe('本文に出てくる形のまま、1語だけ (例: "eroded")'),
				sentence: z.string().describe('その単語を含む本文の1文を、一字一句そのままコピーしたもの'),
				lemma: z.string().describe('辞書の見出し語の形 (原形)。固有名詞以外は小文字'),
				choices: z
					.array(z.string())
					.describe('日本語の意味の選択肢ちょうど4つ。1つだけがこの文での意味'),
				answer: z.number().int().describe('この文での意味の選択肢の番号 (0〜3)')
			})
		)
		.describe('単語テストちょうど5問'),
	aloud: z
		.array(z.string())
		.describe('本文の要になる大事な文を5つ (音読する)。本文からそのまま一字一句コピーする')
});

export type GeneratedPassage = {
	title: string;
	topic: string;
	paragraphs: string[];
	questions: {
		type: (typeof QUESTION_TYPES)[number];
		question: string;
		choices: string[];
		answer: number;
		explanationJa: string;
		evidence: string;
	}[];
	words: {
		word: string;
		sentence: string;
		lemma: string;
		choices: string[];
		answer: number;
	}[];
	aloud: string[];
};

export async function generatePassage(
	level: number,
	recentTitles: string[]
): Promise<GeneratedPassage> {
	const { cefr, words } = LEVELS[level];
	const avoid = recentTitles.length
		? `\n\nRecent passages (pick a clearly different topic and field):\n${recentTitles.map((t) => `- ${t}`).join('\n')}`
		: '';

	const out = await ask({
		schema: PassageSchema,
		effort: 'medium',
		system:
			'You write short reading passages and TOEFL iBT-style reading questions for a Japanese university student preparing for the TOEFL iBT. ' +
			'The student reads the passage without a dictionary, answers the reading questions and a short vocabulary quiz, and then checks the answers.',
		prompt: `Write the next passage and its questions.

## Passage
- Level: CEFR ${cefr}. Mostly vocabulary of this level, plus roughly 8-12 words a step above it that are typical of TOEFL academic reading. Technical terms of the field are fine.
- Length: ${words} words in 3-4 paragraphs.
- Topic: an academic subject in the style of TOEFL reading (natural science, history, social science, arts, technology, etc.). Computing topics are welcome but should not dominate.
- Style: clear expository prose, like a short textbook or magazine article. No glossary, no headings inside the text.${avoid}

## Questions
- Exactly 5 multiple-choice questions in the style of the TOEFL iBT "Read an Academic Passage" task, each with exactly 4 choices and exactly one correct answer.
- Mix the types: at least one factual, one inference and one vocabulary question; the other two from negative factual ("Which is NOT mentioned...") and rhetorical purpose ("Why does the author mention...").
- Make the wrong choices plausible to someone who read carelessly, but clearly wrong for someone who understood the passage.
- Match the difficulty of the questions to the level above.
- Questions and choices in English. explanation_ja: 2-3 sentences in Japanese explaining why the answer is correct (and, if useful, why a tempting wrong choice is wrong).
- evidence: the one sentence of the passage that the answer is based on, copied exactly, character for character.

## Vocabulary quiz
- Exactly 5 single words from the passage that are worth learning for the TOEFL and a step above the level above (the student may well not know them). Not proper nouns, not words every learner knows, and not the word used in the vocabulary reading question.
- word: the word exactly as it appears in the passage (one word, same inflection). sentence: the passage sentence containing it, copied exactly. lemma: its dictionary form.
- choices: 4 short Japanese meanings (e.g. 「浸食する」). Exactly one is the meaning the word has in this sentence.
- The 3 wrong choices must not be guessable by elimination: use other senses of the same word, meanings of words that look or sound similar, or meanings that would fit the grammar of the sentence. Same part of speech and similar length as the correct one.

## Read-aloud sentences
- aloud: the 5 most important sentences of the passage: the ones that carry its key ideas, which the student should remember and will read aloud after the questions. Prefer sentences with natural rhythm and useful structures. Copy each one exactly, character for character, and pick 5 different sentences.`
	});

	if (out.questions.length < 5)
		throw new Error(`問題が ${out.questions.length} 問しかありませんでした`);
	const questions = out.questions.slice(0, 5).map((q) => {
		if (q.choices.length !== 4 || q.answer < 0 || q.answer > 3) {
			throw new Error(`問題の形がおかしいです: ${q.question}`);
		}
		// AI は正解を同じ位置に置きがちなので、選択肢の順番をこちらで混ぜる
		const order = shuffle([0, 1, 2, 3]);
		return {
			type: q.type,
			question: q.question,
			choices: order.map((i) => q.choices[i]),
			answer: order.indexOf(q.answer),
			explanationJa: q.explanation_ja,
			evidence: q.evidence
		};
	});

	// 単語テストは形がおかしいものを捨てる (英文と読解問題は使えるので、全体は失敗にしない)
	const quiz = out.words
		.filter((w) => w.choices.length === 4 && w.answer >= 0 && w.answer <= 3 && /^\S+$/.test(w.word))
		.slice(0, 5)
		.map((w) => {
			const order = shuffle([0, 1, 2, 3]);
			return {
				word: w.word,
				sentence: w.sentence,
				lemma: w.lemma,
				choices: order.map((i) => w.choices[i]),
				answer: order.indexOf(w.answer)
			};
		});

	return {
		title: out.title,
		topic: out.topic,
		paragraphs: out.paragraphs.map((p) => p.trim()).filter(Boolean),
		questions,
		words: quiz,
		aloud: out.aloud.slice(0, 5)
	};
}

function shuffle<T>(xs: T[]): T[] {
	const a = [...xs];
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}

// ---------------------------------------------------------------- 単語の意味

const GlossSchema = z.object({
	items: z.array(
		z.object({
			position: z.number().int().describe('入力で渡された position をそのまま返す'),
			lemma: z.string().describe('辞書の見出し語の形 (原形)。固有名詞以外は小文字'),
			meaning_ja: z.string().describe('この文脈での意味 (日本語、短く)')
		})
	)
});

export async function glossWords(
	body: string,
	words: { position: number; surface: string; sentence: string }[]
): Promise<z.infer<typeof GlossSchema>['items']> {
	const list = words
		.map((w) => `- position ${w.position}: "${w.surface}" in: ${w.sentence}`)
		.join('\n');
	const { items } = await ask({
		schema: GlossSchema,
		effort: 'low',
		system:
			'You are a concise English-Japanese dictionary for a Japanese learner. ' +
			'Give the meaning the word has in the given sentence, not a list of every dictionary sense.',
		prompt: `Passage:
${body}

The learner did not know these words. For each one, return its lemma and its meaning in this context in short Japanese (e.g. 「〜を促進する」「急速に」).
If the word is part of a phrasal verb or idiom in this sentence, give the meaning of the whole phrase and show the phrase in the Japanese, e.g. 「（carry out で）実行する」.

${list}`
	});
	return items;
}
