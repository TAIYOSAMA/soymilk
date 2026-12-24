import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { ANTHROPIC_API_KEY } from '$app/env/private';
import { LEVELS } from '#lib/level.ts';
import { TRAP_KEYS, type ChoiceNote, type Trap } from '#lib/traps.ts';

/**
 * 使うモデル。2026-12-23 に罠つきの問題を Sonnet 5.5 と見比べて、Haiku に決めた (仕様書 5章 フェーズ2d)。
 * (Opus / Sonnet 5.5 にするなら、断られたときに別モデルへ回す `fallbacks` も足すとよい)
 */
const MODEL = 'claude-haiku-5-5';

// apiKey が undefined なら、SDK が環境変数 ANTHROPIC_API_KEY や `ant auth login` の情報を探す
const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

/**
 * Structured Outputs で呼び出し、Zod スキーマどおりの JSON を受け取る共通処理。
 * 英文の生成は考える量が多く出力が数万トークンになることがあるので、上限を大きくとり、
 * そのぶん SDK の決まりで少しずつ受け取る (ストリーミング)。
 */
async function ask<T extends z.ZodType>(opts: {
	schema: T;
	system: string;
	prompt: string;
	effort: 'low' | 'medium' | 'high';
	maxTokens?: number;
}): Promise<z.infer<T>> {
	const res = await client.messages
		.stream({
			model: MODEL,
			max_tokens: opts.maxTokens ?? 16000,
			output_config: { effort: opts.effort, format: zodOutputFormat(opts.schema) },
			system: opts.system,
			messages: [{ role: 'user', content: opts.prompt }]
		})
		.finalMessage();
	if (res.stop_reason === 'refusal') {
		throw new Error(`Claude が回答を断りました: ${res.stop_details?.explanation ?? ''}`);
	}
	if (res.stop_reason === 'max_tokens') {
		throw new Error('出力が長すぎて途中で切れました');
	}
	const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
	try {
		return opts.schema.parse(JSON.parse(text));
	} catch {
		throw new Error('Claude の出力を JSON として読めませんでした');
	}
}

// ---------------------------------------------------------------- 英文と問題の生成

export const QUESTION_TYPES = [
	'main_idea',
	'factual',
	'negative',
	'inference',
	'vocabulary',
	'rhetorical',
	'organization'
] as const;

const PassageSchema = z.object({
	title: z.string(),
	topic: z.string().describe('話題を表す短い英語ラベル (例: "marine biology")'),
	paragraphs: z.array(z.string()).describe('本文の段落。3〜4段落'),
	questions: z
		.array(
			z.object({
				type: z.enum(QUESTION_TYPES),
				question: z.string(),
				choices: z
					.array(
						z.object({
							text: z.string(),
							trap: z.enum([...TRAP_KEYS, 'plain', 'correct']),
							why_ja: z
								.string()
								.describe('本文と比べてどこが違うか (正解なら本文のどこの言い換えか)')
						})
					)
					.describe('選択肢ちょうど4つ'),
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
		notes: ChoiceNote[];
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

/** レベルに合わせて、どの罠を中心に使うか */
function trapLevel(level: number): string {
	if (level <= 3)
		return 'At this level, use mostly the clearest traps (contradiction, not_mentioned, word_match, off_target, purpose, wrong_sense) and only a few of the others.';
	if (level <= 7)
		return 'At this level, prefer the clearer traps (contradiction, not_mentioned, word_match, overstatement, scope, cause, off_target, purpose); use the subtler ones (splice, overinference, swap) now and then.';
	return 'At this level, make most traps subtle (scope, cause, splice, overinference, swap, comparison) and keep the clear ones (contradiction, not_mentioned) for a few choices.';
}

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
		maxTokens: 48000,
		system:
			'You write short reading passages and TOEFL iBT-style reading questions for a Japanese university student preparing for the TOEFL iBT. ' +
			'The student reads the passage without a dictionary, answers the reading questions and a short vocabulary quiz, and then checks the answers.',
		prompt: `Write the next passage and its questions.

## Passage
- Level: CEFR ${cefr}. Mostly vocabulary of this level, plus roughly 8-12 words a step above it that are typical of TOEFL academic reading. Technical terms of the field are fine.
- Length: ${words} words in 3-4 paragraphs.
- Topic: an academic subject in the style of TOEFL reading (history, arts and music, business and economics, life sciences, physical sciences, social sciences, technology, etc.). Computing topics are welcome but should not dominate.
- Style: clear expository prose, like a short textbook or magazine article. No glossary, no headings inside the text.
- Like real TOEFL passages, give the text the features that careful reading questions are built on: qualified claims (some, may, often, in part), at least one cause-and-effect relation, and a comparison, a contrast or two competing views. Spread related details over different paragraphs.${avoid}

## Questions
- Exactly 5 multiple-choice questions in the style of the TOEFL iBT "Read an Academic Passage" task (new format since 2026: about 200 words, 5 questions), each with exactly 4 choices and exactly one correct answer that a careful reader can defend from the passage alone.
- The 5 questions, in this order:
  1. main_idea: "What is the main idea of the passage?" or similar.
  2. factual: a detail stated in the passage.
  3. negative: "All of the following are mentioned in the passage EXCEPT" or "Which of the following is NOT mentioned...".
  4. inference: "What can be inferred about ...?"
  5. one of: vocabulary ("The word X in the passage is closest in meaning to"), rhetorical ("Why does the author mention X?") or organization ("What is the relationship between paragraphs 2 and 3?"). Choose the one that suits this passage best.
- Pointing to a paragraph ("According to paragraph 2, ...") is fine now and then, but not needed.
- The correct answer usually paraphrases the passage instead of copying its words.

### Wrong choices: TOEFL traps
Build each wrong choice on one trap and set its \`trap\`:
- overstatement: makes the claim stronger or more certain than the passage (some → all, may → does, often → always).
- scope: widens or narrows what the claim applies to, or drops a condition (one species → all plants; only in winter → all year). For main_idea questions: a choice that is too narrow or too broad.
- cause: reverses cause and effect, or turns things that merely occur together into a cause.
- comparison: adds a comparison the passage does not make, or compares the wrong things.
- sequence: changes the order of events or the time.
- swap: changes who or what does something, or whose view it is (the roots instead of the stems; the author's view instead of a researcher's).
- contradiction: says the opposite of the passage.
- not_mentioned: plausible, perhaps true in the real world, but not stated in the passage.
- splice: joins details from different parts of the passage into a claim the passage does not make.
- off_target: true according to the passage but does not answer this question (a fact instead of a reason, a detail instead of the main idea, or a detail from another paragraph).
- word_match: reuses the passage's words but means something different.
- overinference: goes further than the passage allows.
- wrong_sense (vocabulary questions): another common meaning of the word that does not fit this context.
- purpose (rhetorical questions): describes what the mentioned thing is instead of why the author mentions it.
- paraphrase (negative questions only): the 3 wrong choices of a negative question ARE in the passage; reword them so they do not look like the passage, and set their trap to "paraphrase".
- plain: simply wrong, with no particular trap. At most 2 in the whole set.
For the correct choice, set \`trap\` to "correct" — in negative questions too (the one choice that is NOT mentioned is the correct choice).
${trapLevel(level)}

### The choices alone must not give the answer away
A test-wise student who has NOT read the passage must not be able to pick the answer from the choices or from general knowledge. This is the most important rule.
- Every wrong choice is as specific, sensible and well-formed as the correct one: something a reader could believe if they had not read the passage, or had misread it. Never write silly or obviously wrong choices. Wrong choices can be true in the real world; what matters is whether this passage supports them.
- Wrong choices carry details too, taken from or modeled on the passage, so the correct answer is not the only specific one.
- The correct answer is not the longest or the most carefully hedged choice. Keep the 4 choices similar in length (within a few words), structure and tone.
- In at least one question, the correct answer contains a strong word (all, only, never, always, entirely) that the passage supports, and at least one wrong choice in the set is hedged (some, may, partly).
- In some questions the correct answer reuses a key word of the passage, and some wrong choices paraphrase.
- By question type:
  - vocabulary: all 4 choices are words that fit the sentence grammatically and would make sense in it; only one keeps the meaning.
  - rhetorical: all 4 choices are purposes in the same form ("To show that...", "To illustrate..."), each about something in the passage.
  - organization: all 4 choices describe a relationship in the same form ("Paragraph 3 explains...").
  - negative: the one choice that is not mentioned fits the topic as well as the other three.
- Use no trap more than twice in the whole set, and vary the traps from question to question.
- Before you answer, check each question with the passage covered: if the answer can be guessed from the choices alone, rewrite the choices.

### Explanations (Japanese)
- explanation_ja: 2-3 sentences on why the correct answer is right, pointing to what the passage says.
- why_ja for each choice: one short sentence. For a wrong choice, compare it with the passage: say what the passage says and where the choice differs (e.g. 「本文は一部の種の話で、すべての植物の話ではない。」). Do not name the trap in why_ja. For the correct choice, say which part of the passage it paraphrases.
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
		if (q.choices.length !== 4) {
			throw new Error(`問題の形がおかしいです: ${q.question}`);
		}
		// 正解は、"correct" の印がちょうど 1 つならそちらを信じる。
		// AI は番号を書き間違えることがあるが、選択肢ごとの印と説明は合っていることが多いため (仕様書 5章 フェーズ2d)
		const marked = q.choices.flatMap((c, i) => (c.trap === 'correct' ? [i] : []));
		const answer = marked.length === 1 ? marked[0] : q.answer;
		if (answer < 0 || answer > 3) {
			throw new Error(`問題の形がおかしいです: ${q.question}`);
		}
		// AI は正解を同じ位置に置きがちなので、選択肢の順番をこちらで混ぜる
		const order = shuffle([0, 1, 2, 3]);
		return {
			type: q.type,
			question: q.question,
			choices: order.map((i) => q.choices[i].text),
			answer: order.indexOf(answer),
			explanationJa: q.explanation_ja,
			evidence: q.evidence,
			notes: order.map((i): ChoiceNote => {
				const { trap, why_ja } = q.choices[i];
				const used = i !== answer && trap !== 'plain' && trap !== 'correct';
				return { why: why_ja, trap: used ? (trap as Trap) : null };
			})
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
