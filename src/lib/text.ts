/**
 * 本文を単語や文の単位に区切る。サーバーとブラウザの両方で使える (DB には触らない)。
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

/** 1つの文と、それが本文のどのトークンからどのトークンまでか */
export type SentenceSpan = { text: string; start: number; end: number };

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

/** 本文を文に区切り、それぞれがどのトークンの範囲かを返す */
export function sentenceSpans(body: string): SentenceSpan[] {
	const spans: SentenceSpan[] = [];
	let i = 0;
	for (const paragraph of splitParagraphs(body)) {
		// 段落の中の各トークンが、段落の何文字目から始まるか
		const tokens = Array.from(wordSegmenter.segment(paragraph), (seg) => ({
			i: i++,
			at: seg.index,
			isWord: seg.isWordLike ?? false
		}));
		for (const s of sentenceSegmenter.segment(paragraph)) {
			const inside = tokens.filter((t) => t.at >= s.index && t.at < s.index + s.segment.length);
			// 文の後ろの空白は含めない
			while (
				inside.length &&
				!inside[inside.length - 1].isWord &&
				/^\s+$/.test(paragraph[inside[inside.length - 1].at])
			) {
				inside.pop();
			}
			if (inside.length === 0) continue;
			spans.push({ text: s.segment.trim(), start: inside[0].i, end: inside[inside.length - 1].i });
		}
	}
	return spans;
}

/** position 番目の単語と、それを含む1文を返す。単語でなければ null。 */
export function wordAt(
	body: string,
	position: number
): { surface: string; sentence: string } | null {
	const token = tokenize(body)
		.flat()
		.find((t) => t.i === position);
	if (!token?.isWord) return null;
	const sentence = sentenceSpans(body).find((s) => s.start <= position && position <= s.end);
	return { surface: token.text, sentence: sentence?.text ?? '' };
}

/**
 * AI が「本文からそのまま抜き出した」と言う文が、本文のどの文にあたるかを探す。
 * 引用符の種類や空白の違いは無視する。見つからなければ null。
 */
export function findSentence(body: string, quote: string): SentenceSpan | null {
	const q = normalize(quote);
	if (!q) return null;
	const spans = sentenceSpans(body);
	return (
		spans.find((s) => normalize(s.text) === q) ??
		spans.find((s) => normalize(s.text).includes(q) || q.includes(normalize(s.text))) ??
		null
	);
}

/**
 * AI が単語テストに選んだ単語が、本文の何番目のトークンかを探す。
 * まず AI が引用した文の中で探し、文が見つからなければ本文全体の最初の出現を使う。
 * 大文字・小文字は区別しない。見つからなければ null。
 */
export function findWord(body: string, sentence: string, word: string): number | null {
	const w = normalize(word);
	const tokens = tokenize(body)
		.flat()
		.filter((t) => t.isWord && normalize(t.text) === w);
	const span = findSentence(body, sentence);
	const inSentence = span && tokens.find((t) => span.start <= t.i && t.i <= span.end);
	return (inSentence || tokens[0])?.i ?? null;
}

/**
 * 音読する文 (フェーズ2b)。AI が英文を作るときに選んだ文を本文の文に合わせ、本文の順に並べる。
 * お手本の音声もこの順番 (0〜4) で作るので、画面と音声で同じ関数を使う。
 */
export function aloudSpans(body: string, candidates: string[], count = 5): SentenceSpan[] {
	const picked: SentenceSpan[] = [];
	for (const c of candidates) {
		const s = findSentence(body, c);
		if (s && !picked.some((p) => p.start === s.start)) picked.push(s);
	}
	return picked.sort((a, b) => a.start - b.start).slice(0, count);
}

/**
 * 例文の中の単語を太字にするため、前・単語・後の3つに分ける。
 * "an" が "plant" の中に見つかるようなことがないよう、単語の切れ目で探す。見つからなければ [文, '', '']。
 */
export function splitAround(sentence: string, word: string): [string, string, string] {
	const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const m = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'u').exec(sentence);
	if (!m) return [sentence, '', ''];
	return [sentence.slice(0, m.index), m[0], sentence.slice(m.index + m[0].length)];
}

function normalize(s: string): string {
	return s
		.toLowerCase()
		.replace(/[\u2018\u2019]/g, "'")
		.replace(/[\u201c\u201d]/g, '"')
		.replace(/\s+/g, ' ')
		.trim();
}
