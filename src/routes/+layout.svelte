<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import Header from '#lib/components/Header.svelte';
	import Tabs from '#lib/components/Tabs.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="app">
	<Header progress={data.progress} />
	<div class="body">
		<Tabs />
		<main>{@render children()}</main>
	</div>
</div>

<style>
	/* 色はライトとダークの組で書く (light-dark)。テーマは color-scheme で切り替わる:
	   初期値は端末に合わせ、設定で Light / Dark にしたら html に data-theme が付く */
	:global(:root) {
		color-scheme: light dark;
		--bg: light-dark(#fdfcf8, #1b1b1d);
		--fg: light-dark(#222, #e8e6e1);
		--muted: light-dark(#666, #a3a19c);
		--line: light-dark(#e5e2da, #38383c);
		--card: light-dark(#f4f2ec, #232327);
		--pop: light-dark(#fff, #2f2f35);
		--accent: #3d6fb6;
		/* 選んでいるタブ・ボタン */
		--on: light-dark(#2f62a8, #8db4ec);
		--on-bg: light-dark(rgba(61, 111, 182, 0.12), rgba(110, 150, 220, 0.16));
		/* ハイライト (案⑤: 文字の色だけ変える) */
		--mark: light-dark(#a8742a, #e3c98a);
		/* 正解・不正解・根拠の文 */
		--ok: light-dark(#2f62a8, #8db4ec);
		--ok-bg: rgba(61, 111, 182, 0.14);
		--ng: light-dark(#b45309, #eda469);
		--ng-bg: rgba(224, 138, 60, 0.12);
		--ev: light-dark(rgba(61, 111, 182, 0.14), rgba(110, 150, 220, 0.22));
		/* 下のタブの高さ (縦長の画面)。下に固定するものはこの分だけ上げる */
		--tabs-h: calc(57px + env(safe-area-inset-bottom));
	}
	:global(:root[data-theme='light']) {
		color-scheme: light;
	}
	:global(:root[data-theme='dark']) {
		color-scheme: dark;
	}
	:global(body) {
		margin: 0;
		background: var(--bg);
		color: var(--fg);
		font-family:
			system-ui,
			-apple-system,
			'Hiragino Sans',
			'Noto Sans JP',
			sans-serif;
	}
	:global(button) {
		font: inherit;
		color: inherit;
	}
	/* 主なボタン (Check / Next) */
	:global(.primary) {
		width: 100%;
		min-height: 54px;
		border: none;
		border-radius: 12px;
		background: var(--accent);
		color: #fff;
		font-size: 1.0625rem;
		font-weight: 600;
		cursor: pointer;
	}
	:global(.primary:disabled) {
		opacity: 0.4;
		cursor: default;
	}

	main {
		padding-bottom: var(--tabs-h);
	}
	/* 横向きで幅が広いとき: 上のバーの下に、左のタブと中身を並べる。中身はそれぞれの枠でスクロールする */
	@media (orientation: landscape) and (min-width: 900px) {
		:global(:root) {
			--tabs-h: 0px;
		}
		.app {
			height: 100dvh;
			display: flex;
			flex-direction: column;
		}
		.body {
			flex: 1;
			min-height: 0;
			display: flex;
		}
		main {
			flex: 1;
			min-width: 0;
			display: flex;
			flex-direction: column;
			padding-bottom: 0;
		}
	}
</style>
