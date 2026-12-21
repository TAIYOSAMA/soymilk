import type { Token } from '#lib/text.ts';

/** ブラウザに渡す「今日の英文」 */
export type PassageView = {
	id: number;
	date: string;
	title: string;
	topic: string;
	status: 'unread' | 'checked';
	paragraphs: Token[][];
	highlights: HighlightView[];
};

/** ハイライトした単語 (答え合わせ前は lemma / meaningJa が null) */
export type HighlightView = {
	position: number;
	surface: string;
	lemma: string | null;
	meaningJa: string | null;
	sentence: string;
};
