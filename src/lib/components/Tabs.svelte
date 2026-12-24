<script lang="ts">
	import { page } from '$app/state';
	import Icon from './Icon.svelte';

	// 縦長の画面では下に横に並べ、横向きの 2 列の画面では左端に縦に並べる (Settings は左下)。
	// 名前は出さずアイコンだけ (読み上げ用に aria-label は付ける)。
	const tabs = [
		{ href: '/', label: 'Read', icon: 'read' },
		{ href: '/activity', label: 'Activity', icon: 'activity' },
		{ href: '/settings', label: 'Settings', icon: 'settings' }
	] as const;
</script>

<nav aria-label="Tabs" data-tabs>
	{#each tabs as tab (tab.href)}
		<a
			href={tab.href}
			class={['tab', tab.icon]}
			aria-label={tab.label}
			aria-current={page.url.pathname === tab.href ? 'page' : undefined}
		>
			<Icon name={tab.icon} size={24} weight={1.8} />
		</a>
	{/each}
</nav>

<style>
	nav {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 3;
		display: flex;
		padding: 4px 12px env(safe-area-inset-bottom);
		border-top: 1px solid var(--line);
		background: var(--glass);
		-webkit-backdrop-filter: var(--blur);
		backdrop-filter: var(--blur);
	}
	.tab {
		position: relative;
		flex: 1;
		min-height: 52px;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--muted);
		-webkit-tap-highlight-color: transparent;
	}
	.tab[aria-current='page'] {
		color: var(--on);
	}
	@media (orientation: landscape) and (min-width: 900px) {
		nav {
			position: static;
			flex: none;
			flex-direction: column;
			width: 48px;
			padding: 8px 0;
			border-top: none;
			border-right: 1px solid var(--line);
		}
		.tab {
			flex: none;
			min-height: 60px;
		}
		/* VS Code の左のバーのように、設定は下に離して置く */
		.settings {
			margin-top: auto;
		}
		.tab[aria-current='page']::before {
			content: '';
			position: absolute;
			left: 0;
			top: 10px;
			bottom: 10px;
			width: 3px;
			border-radius: 0 3px 3px 0;
			background: var(--on);
		}
	}
</style>
