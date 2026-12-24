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
	   初期値は端末に合わせ、設定で Light / Dark にしたら html に data-theme が付く。
	   値は DESIGN.md (Apple) の色と形。soymilk 向けに変えたところは DESIGN.md の「soymilk adaptation」 */
	:global(:root) {
		color-scheme: light dark;
		/* 読む面は白、カード・右の列・設定のまとまりは parchment */
		--bg: light-dark(#ffffff, #000000);
		--fg: light-dark(#1d1d1f, #f5f5f7);
		--muted: light-dark(#6e6e73, #a1a1a6);
		--line: light-dark(#e0e0e0, #38383a);
		--card: light-dark(#f5f5f7, #1d1d1f);
		--pop: light-dark(#ffffff, #272729);
		/* 丸いボタンの面 (再生ボタン) */
		--chip: light-dark(rgba(210, 210, 215, 0.64), rgba(255, 255, 255, 0.12));
		/* ボタンの塗り (白い文字を載せる)。ダークでも同じ青 */
		--accent: #0066cc;
		/* 選んでいるタブ・ボタン・リンク。ダークでは明るい青 */
		--on: light-dark(#0066cc, #2997ff);
		--on-bg: light-dark(rgba(0, 102, 204, 0.1), rgba(41, 151, 255, 0.18));
		--focus: light-dark(#0071e3, #2997ff);
		/* ハイライト (案⑤: 文字の色だけ変える) */
		--mark: light-dark(#a8742a, #e3c98a);
		/* 正解・不正解・根拠の文 */
		--ok: var(--on);
		--ok-bg: var(--on-bg);
		--ng: light-dark(#b45309, #eda469);
		--ng-bg: rgba(224, 138, 60, 0.12);
		--ev: light-dark(rgba(0, 102, 204, 0.12), rgba(41, 151, 255, 0.22));
		/* 草のカレンダー (0 = 読んでいない日、4 = ノルマ達成) とグラフ。
		   ライトは淡い→濃い、ダークは暗い→明るい (どちらも隣の段階と見分けられることを確かめた) */
		--heat-0: light-dark(#e3e3e8, #2c2c2e);
		--heat-1: light-dark(#84b9f3, #1757ac);
		--heat-2: light-dark(#338ced, #2370cd);
		--heat-3: light-dark(#1b64be, #519ced);
		--heat-4: light-dark(#0e3d7e, #9dc8f7);
		--chart: var(--on);
		/* 角の丸み */
		--r-xs: 5px;
		--r-sm: 8px;
		--r-md: 11px;
		--r-lg: 18px;
		--r-pill: 9999px;
		/* 上のバーと下のタブのすりガラス */
		--glass: color-mix(in srgb, var(--bg) 80%, transparent);
		--blur: saturate(180%) blur(20px);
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
			'SF Pro Text',
			system-ui,
			-apple-system,
			BlinkMacSystemFont,
			'Hiragino Sans',
			'Noto Sans JP',
			sans-serif;
		letter-spacing: -0.022em;
		-webkit-font-smoothing: antialiased;
	}
	/* 日本語は字間を詰めると読みにくい */
	:global(:lang(ja)) {
		letter-spacing: 0;
	}
	:global(h1),
	:global(h2) {
		font-weight: 600;
	}
	:global(button) {
		font: inherit;
		letter-spacing: inherit;
		color: inherit;
	}
	:global(button:focus-visible) {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}
	/* 主なボタン (Check / Next) */
	:global(.primary) {
		width: 100%;
		min-height: 50px;
		border: none;
		border-radius: var(--r-pill);
		background: var(--accent);
		color: #fff;
		font-size: 1.0625rem;
		cursor: pointer;
		transition: scale 0.15s;
	}
	/* 押しているあいだ少し縮む。横いっぱいのボタンなので控えめに */
	:global(.primary:active:not(:disabled)) {
		scale: 0.98;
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
