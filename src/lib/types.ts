import type { Token } from '#lib/text.ts';

/** ブラウザに渡す、今読んでいる英文 */
export type PassageView = {
	id: number;
	title: string;
	topic: string;
	status: 'reading' | 'checked';
	paragraphs: Token[][];
	highlights: HighlightView[];
	questions: QuestionView[];
	/** 正答数。答え合わせ前は null */
	score: number | null;
};

/** ハイライトした単語 (答え合わせ前は lemma / meaningJa が null) */
export type HighlightView = {
	position: number;
	surface: string;
	lemma: string | null;
	meaningJa: string | null;
	sentence: string;
};

/** 読解問題。答え合わせ前は result が null (正解をブラウザに渡さない) */
export type QuestionView = {
	number: number;
	question: string;
	choices: string[];
	chosen: number | null;
	result: {
		answer: number;
		explanationJa: string;
		/** 根拠の文が本文のどのトークンからどのトークンまでか。見つからなければ null */
		evidence: { start: number; end: number } | null;
	} | null;
};

/** 今日の進み具合 */
export type Progress = { done: number; quota: number };
