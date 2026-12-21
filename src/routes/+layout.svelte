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
		--muted: #777;
		--line: #e5e2da;
		--mark: #ffe58a;
		--accent: #3d6fb6;
		color-scheme: light dark;
	}
	@media (prefers-color-scheme: dark) {
		:global(:root) {
			--bg: #1b1b1d;
			--fg: #e8e6e1;
			--muted: #999;
			--line: #333;
			--mark: #6b5a12;
			--accent: #4f7fc4;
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
	:global(main) {
		max-width: 40rem;
		margin: 0 auto;
		padding: 1.5rem 1.25rem calc(3rem + env(safe-area-inset-bottom));
	}
</style>
