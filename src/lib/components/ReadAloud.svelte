<script lang="ts">
	import { canSpeak, speak, stopSpeaking } from '#lib/speech.ts';
	import type { Token } from '#lib/text.ts';
	import Icon from './Icon.svelte';

	let {
		passageId,
		paragraphs,
		aloud,
		isMarked
	}: {
		passageId: number;
		paragraphs: Token[][];
		/** 音読する文 (本文のトークンの範囲)。お手本の音声もこの順番 (0〜4) */
		aloud: { start: number; end: number }[];
		/** わからなかった単語か (文の中で色を変える) */
		isMarked: (i: number) => boolean;
	} = $props();

	// 文ごとのトークン
	const sentences = $derived.by(() => {
		const tokens = paragraphs.flat();
		return aloud.map(({ start, end }) => tokens.filter((t) => start <= t.i && t.i <= end));
	});

	// 読み上げ中の文の番号
	let playing = $state<number | null>(null);
	// ボタンを出すか (音声ファイルかブラウザの読み上げのどちらかが使えるとき)。
	// サーバーで描くときはわからないので、ブラウザで表示されてから決める
	let ready = $state(false);

	// サーバーが Kokoro で作ったお手本の音声 (ダウンロードしたものの URL)。まだなら undefined
	const urls: (string | undefined)[] = [];
	let player: HTMLAudioElement | undefined;

	$effect(() => {
		ready = true;
		player = new Audio();
		let stopped = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		// 音声を先にダウンロードしておく。iPad の Safari は、タップしたその場で再生を始めないと
		// 再生させてくれないので、タップしてからダウンロードするのでは間に合わない。
		// まだできていない文は、少し待ってからもう一度取りにいく (2 分くらいまで)。
		async function fetchAll(tries: number) {
			for (const i of aloud.keys()) {
				if (urls[i] || stopped) continue;
				const res = await fetch(`/api/audio/${passageId}/${i}`).catch(() => null);
				if (res?.ok) urls[i] = URL.createObjectURL(await res.blob());
			}
			if (!stopped && tries > 0 && aloud.some((_, i) => !urls[i])) {
				timer = setTimeout(() => fetchAll(tries - 1), 5000);
			}
		}
		fetchAll(24);

		// 画面を離れたら (Next など) 止めて片付ける
		return () => {
			stopped = true;
			clearTimeout(timer);
			player?.pause();
			stopSpeaking();
			urls.forEach((u) => u && URL.revokeObjectURL(u));
		};
	});

	function stop() {
		player?.pause();
		stopSpeaking();
		playing = null;
	}

	function toggle(index: number) {
		if (playing === index) return stop();
		stop();
		playing = index;
		// 別の文を再生し始めたときにも前の文の「終わった」が来るので、自分のときだけ戻す
		const done = () => {
			if (playing === index) playing = null;
		};
		const url = urls[index];
		if (url && player) {
			player.src = url;
			player.onended = done;
			player.onerror = done;
			player.play().catch(done);
		} else if (canSpeak()) {
			// 音声がまだできていない・作れなかったときは、ブラウザの読み上げで代わりに読む
			speak(sentences[index].map((t) => t.text).join(''), done);
		} else {
			done();
		}
	}
</script>

{#if sentences.length > 0}
	<section>
		<h2>Read aloud</h2>
		{#each sentences as tokens, si (si)}
			<div class={['line', playing === si && 'playing']}>
				{#if ready}
					<button
						type="button"
						class="play"
						aria-label={playing === si ? 'Stop' : 'Play'}
						onclick={() => toggle(si)}
					>
						<Icon
							name={playing === si ? 'stop' : 'play'}
							size={18}
							color={playing === si ? 'var(--on)' : 'currentColor'}
						/>
					</button>
				{/if}
				<!-- タグのあいだに空白を入れると文に余計な空白が出るので、整形しない -->
				<!-- prettier-ignore -->
				<p>{#each tokens as t (t.i)}<span class={[isMarked(t.i) && 'marked']}>{t.text}</span>{/each}</p>
			</div>
		{/each}
	</section>
{/if}

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	h2 {
		margin: 0 0 4px;
		font-size: 1.3125rem;
		letter-spacing: 0.011em;
	}
	.line {
		display: flex;
		gap: 14px;
		align-items: flex-start;
		padding: 16px;
		border-radius: var(--r-lg);
		border: 1px solid var(--line);
		background: var(--card);
	}
	.line.playing {
		border-color: var(--on);
	}
	.play {
		flex: none;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: none;
		background: var(--chip);
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		transition: scale 0.15s;
	}
	.play:active {
		scale: 0.95;
	}
	.playing .play {
		background: var(--on-bg);
	}
	p {
		margin: 0;
		flex: 1;
		min-width: 0;
		font-size: 1.125rem;
		line-height: 1.7;
	}
	.marked {
		color: var(--mark);
	}
</style>
