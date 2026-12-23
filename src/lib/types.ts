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
	/** 単語テスト (フェーズ2a-2 より前の英文には無い) */
	wordQuestions: WordQuestionView[];
	/** 音読する文 (本文のトークンの範囲)。答え合わせ前は空 */
	aloud: { start: number; end: number }[];
	/** 読解問題の正答数。答え合わせ前は null */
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

/** 単語テスト。答え合わせ前は result が null */
export type WordQuestionView = {
	number: number;
	/** 本文での形 (問題の文の中で太字にする) */
	surface: string;
	lemma: string;
	sentence: string;
	/** 日本語の選択肢 4 つ。「わからない」は画面で足す (番号 4) */
	choices: string[];
	chosen: number | null;
	result: { answer: number } | null;
};

/** 今日の進み具合 */
export type Progress = { done: number; quota: number };

/** アプリの設定 (サーバーの DB に保存。どの端末でも同じ) */
export type Settings = { dailyQuota: number; dayStartHour: number };
