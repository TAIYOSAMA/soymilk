<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}

<style>
	:global(:root) {
		--bg: #fdfcf8;
		--fg: #222;
		--muted: #666;
		--line: #e5e2da;
		--card: #f4f2ec;
		--pop: #fff;
		--accent: #3d6fb6;
		/* ハイライト (案②: 薄い黄色を敷くだけ) */
		--mark: rgba(255, 196, 0, 0.22);
		/* 正解・不正解・根拠の文 */
		--ok: #2f62a8;
		--ok-bg: rgba(61, 111, 182, 0.14);
		--ng: #b45309;
		--ng-bg: rgba(224, 138, 60, 0.12);
		--ev: rgba(61, 111, 182, 0.14);
		color-scheme: light dark;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root) {
			--bg: #1b1b1d;
			--fg: #e8e6e1;
			--muted: #a3a19c;
			--line: #38383c;
			--card: #232327;
			--pop: #2f2f35;
			--mark: rgba(240, 196, 70, 0.18);
			--ok: #8db4ec;
			--ng: #eda469;
			--ev: rgba(110, 150, 220, 0.22);
		}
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
		font-size: 17px;
		font-weight: 600;
		cursor: pointer;
	}
	:global(.primary:disabled) {
		opacity: 0.4;
		cursor: default;
	}
</style>
