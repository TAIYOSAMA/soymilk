/**
 * 本文を単語単位に区切る。サーバーとブラウザの両方で使える (DB には触らない)。
 *
 * position (何番目のトークンか) を単語の ID として DB に保存するので、
 * 同じ本文からは必ず同じ区切りが出ることが大事。区切るのはサーバー側だけにして、
 * 結果をブラウザに渡している。
 */

export type Token = {
	/** 本文全体での通し番号 (= highlights.position) */
	i: number;
	text: string;
	/** 単語か (空白・記号なら false でタップできない) */
	isWord: boolean;
};

const wordSegmenter = new Intl.Segmenter('en', { granularity: 'word' });
const sentenceSegmenter = new Intl.Segmenter('en', { granularity: 'sentence' });

/** 段落は空行で区切られている前提 */
export function splitParagraphs(body: string): string[] {
	return body
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean);
}

/** 段落ごとのトークン列にする */
export function tokenize(body: string): Token[][] {
	let i = 0;
	return splitParagraphs(body).map((paragraph) =>
		Array.from(wordSegmenter.segment(paragraph), (seg) => ({
			i: i++,
			text: seg.segment,
			isWord: seg.isWordLike ?? false
		}))
	);
}

/** position 番目の単語と、それを含む1文を返す。単語でなければ null。 */
export function wordAt(
	body: string,
	position: number
): { surface: string; sentence: string } | null {
	let i = 0;
	for (const paragraph of splitParagraphs(body)) {
		for (const seg of wordSegmenter.segment(paragraph)) {
			if (i++ !== position) continue;
			if (!seg.isWordLike) return null;
			// 段落を文に区切り、この単語の位置 (seg.index) を含む文を探す
			for (const s of sentenceSegmenter.segment(paragraph)) {
				if (seg.index >= s.index && seg.index < s.index + s.segment.length) {
					return { surface: seg.segment, sentence: s.segment.trim() };
				}
			}
			return { surface: seg.segment, sentence: paragraph };
		}
	}
	return null;
}
