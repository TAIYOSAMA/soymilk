/**
 * 音読のお手本の読み上げ (ブラウザの Web Speech API)。ブラウザでだけ使う。
 * 声の質が物足りなければ、自宅サーバーで音声ファイルを作る方式に移る (仕様書 3 章)。
 */

/** 読み上げの速さ。調整はしない (変数を増やさないため。仕様書 2b) */
const RATE = 1;

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * 英語の声のうち、いちばん自然そうなものを選ぶ。
 * iPad / Mac は "Enhanced" や "Premium" の声 (設定 → アクセシビリティ → 読み上げコンテンツ で追加できる) が自然。
 */
function pickVoice(): SpeechSynthesisVoice | undefined {
	const voices = speechSynthesis
		.getVoices()
		.filter((v) => v.lang.replace('_', '-').startsWith('en-'));
	const score = (v: SpeechSynthesisVoice) =>
		(/premium|enhanced|natural|neural/i.test(v.name) ? 4 : 0) +
		(v.lang.replace('_', '-') === 'en-US' ? 2 : 0) +
		(v.localService ? 1 : 0);
	return voices.sort((a, b) => score(b) - score(a))[0];
}

/** 読み上げる。前の読み上げは止める。読み終わるか止められたら onEnd が呼ばれる */
export function speak(text: string, onEnd: () => void) {
	speechSynthesis.cancel();
	const u = new SpeechSynthesisUtterance(text);
	u.lang = 'en-US';
	const voice = pickVoice();
	if (voice) u.voice = voice;
	u.rate = RATE;
	u.onend = onEnd;
	u.onerror = onEnd;
	speechSynthesis.speak(u);
}

export function stopSpeaking() {
	if (canSpeak()) speechSynthesis.cancel();
}
