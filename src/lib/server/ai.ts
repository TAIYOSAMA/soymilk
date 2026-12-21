import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { ANTHROPIC_API_KEY } from '$app/env/private';

/**
 * 使うモデル。質が物足りなければ 'claude-sonnet-5-5' や 'claude-opus-5-5' に変える。
 * (Opus / Sonnet 5.5 にするなら、断られたときに別モデルへ回す `fallbacks` も足すとよい)
 */
const MODEL = 'claude-haiku-5-5';

/** フェーズ1ではレベルは固定。フェーズ4で自動調整にする */
export const LEVEL = 'CEFR B1-B2 (TOEFL iBT 70-90 程度)';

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

// ---------------------------------------------------------------- 英文生成

const PassageSchema = z.object({
	title: z.string(),
	topic: z.string().describe('話題を表す短い英語ラベル (例: "marine biology")'),
	paragraphs: z.array(z.string()).describe('本文の段落。3〜4段落')
});
export type GeneratedPassage = z.infer<typeof PassageSchema>;

export async function generatePassage(recentTitles: string[]): Promise<GeneratedPassage> {
	const avoid = recentTitles.length
		? `\n\nRecent passages (pick a clearly different topic):\n${recentTitles.map((t) => `- ${t}`).join('\n')}`
		: '';
	return ask({
		schema: PassageSchema,
		effort: 'medium',
		system:
			'You write short reading passages for a Japanese university student preparing for the TOEFL iBT. ' +
			'The student reads one passage a day on a phone, taps words they do not know, and checks the meanings afterwards.',
		prompt: `Write today's passage.

- Level: ${LEVEL}. Mostly common vocabulary, plus roughly 8-12 words that are a step above this level and typical of TOEFL academic reading.
- Length: 150-250 words in 3-4 paragraphs.
- Topic: an academic subject in the style of TOEFL reading (natural science, history, social science, technology, etc.). Computing topics are welcome but should not dominate.
- Style: clear expository prose, like a short textbook or magazine article. No glossary, no questions, no headings inside the text.${avoid}`
	});
}

// ---------------------------------------------------------------- 答え合わせ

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
