/**
 * 端末ごとの表示設定 (文字サイズ・テーマ)。iPad とスマホで変えられるように、
 * サーバーではなくブラウザの localStorage に保存する。
 * 画面を描く前に当てないとちらつくので、src/app.html にも同じことをする小さなスクリプトがある。
 * キーや値の形を変えたら、そちらも直すこと。
 */

export const DISPLAY_KEY = 'soymilk:display';

/** 文字サイズ (画面全体の文字の倍率)。真ん中が初期値 */
export const TEXT_SIZES = [0.875, 0.9375, 1, 1.125, 1.25];
export const THEMES = ['auto', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export type Display = {
	/** TEXT_SIZES の何番目か */
	size: number;
	theme: Theme;
};

export const DEFAULT_DISPLAY: Display = { size: 2, theme: 'auto' };

export function loadDisplay(): Display {
	try {
		const saved = JSON.parse(localStorage.getItem(DISPLAY_KEY) ?? '{}');
		return {
			size:
				Number.isInteger(saved.size) && saved.size >= 0 && saved.size < TEXT_SIZES.length
					? saved.size
					: DEFAULT_DISPLAY.size,
			theme: THEMES.includes(saved.theme) ? saved.theme : DEFAULT_DISPLAY.theme
		};
	} catch {
		return DEFAULT_DISPLAY;
	}
}

export function saveDisplay(display: Display) {
	localStorage.setItem(DISPLAY_KEY, JSON.stringify(display));
	applyDisplay(display);
}

/** 文字の大きさは html の font-size で変える (文字の大きさはどこも rem で書いてある) */
export function applyDisplay({ size, theme }: Display) {
	const root = document.documentElement;
	root.style.fontSize = size === DEFAULT_DISPLAY.size ? '' : `${TEXT_SIZES[size] * 100}%`;
	if (theme === 'auto') delete root.dataset.theme;
	else root.dataset.theme = theme;
}
