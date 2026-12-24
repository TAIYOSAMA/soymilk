/**
 * TOEFL の読解問題の、間違いの選択肢の罠 (仕様書 5章)。
 * AI は英文を作るとき、間違いの選択肢ごとにどの罠を使ったかをこのキーで付ける。
 * 答え合わせでは、選択肢の説明のあとに日本語の名前を小さく添える。
 */
export const TRAPS = {
	overstatement: '言い過ぎ',
	scope: '範囲のズレ',
	cause: '因果のズレ',
	comparison: '比較のズレ',
	sequence: '順序のズレ',
	swap: 'すり替え',
	contradiction: '本文と逆',
	not_mentioned: '本文にない',
	splice: 'ツギハギ',
	off_target: '問いとズレ',
	word_match: '単語だけ一致',
	overinference: '推測しすぎ',
	wrong_sense: '別の意味',
	purpose: '目的のすり替え',
	paraphrase: '言い換え'
} as const;

export type Trap = keyof typeof TRAPS;

export const TRAP_KEYS = Object.keys(TRAPS) as [Trap, ...Trap[]];

/** 選択肢ごとの説明。罠を使っていない選択肢 (正解・罠なし) は trap が null */
export type ChoiceNote = { why: string; trap: Trap | null };
