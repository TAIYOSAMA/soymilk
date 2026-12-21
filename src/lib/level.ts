/**
 * 公文式のレベル調整 (仕様書 6章)。
 *
 * レベルは DB に保存せず、答え合わせした英文の成績を古い順に並べて、
 * 最初から「上げる・下げる」の決まりを当てはめ直して求める。
 * こうすると、決まりを変えたときも過去の成績からすぐ計算し直せる。
 */

export const START_LEVEL = 3;
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 10;

/** 上げる: 今のレベルで直近 3 本の平均が 4 問以上 */
const UP_WINDOW = 3;
const UP_AVERAGE = 4;
/** 下げる: 2 問以下が 2 本続いた */
const DOWN_WINDOW = 2;
const DOWN_MAX_SCORE = 2;

/** scores: 答え合わせした英文の正答数 (0〜5) を古い順に */
export function levelAfter(scores: number[]): number {
	let level = START_LEVEL;
	let atLevel: number[] = []; // 今のレベルになってからの成績

	for (const score of scores) {
		atLevel.push(score);
		const recentUp = atLevel.slice(-UP_WINDOW);
		const recentDown = atLevel.slice(-DOWN_WINDOW);

		if (recentUp.length === UP_WINDOW && average(recentUp) >= UP_AVERAGE && level < MAX_LEVEL) {
			level++;
			atLevel = [];
		} else if (
			recentDown.length === DOWN_WINDOW &&
			recentDown.every((s) => s <= DOWN_MAX_SCORE) &&
			level > MIN_LEVEL
		) {
			level--;
			atLevel = [];
		}
	}
	return level;
}

function average(xs: number[]): number {
	return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** 英文を作るときに AI に渡す、レベルごとの目安 */
export const LEVELS: Record<number, { cefr: string; words: string }> = {
	1: { cefr: 'A2', words: '120-150' },
	2: { cefr: 'A2+', words: '130-160' },
	3: { cefr: 'B1- (lower B1)', words: '150-180' },
	4: { cefr: 'B1', words: '160-200' },
	5: { cefr: 'B1+ (upper B1)', words: '180-220' },
	6: { cefr: 'B2- (lower B2)', words: '190-230' },
	7: { cefr: 'B2', words: '200-240' },
	8: { cefr: 'B2+ (upper B2)', words: '210-250' },
	9: { cefr: 'C1- (lower C1)', words: '220-260' },
	10: { cefr: 'C1', words: '230-280' }
};
