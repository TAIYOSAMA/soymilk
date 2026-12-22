<script lang="ts">
	// 線で描いたアイコン (絵文字は端末ごとに見た目が変わるので使わない)
	let {
		name,
		size = 20,
		color = 'currentColor'
	}: { name: 'correct' | 'wrong' | 'chevron' | 'close'; size?: number; color?: string } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke={color}
	stroke-width="2.2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'correct'}
		<circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 10" />
	{:else if name === 'wrong'}
		<circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" />
	{:else if name === 'close'}
		<path d="M6 6l12 12M18 6 6 18" />
	{:else}
		<path d="m9 6 6 6-6 6" />
	{/if}
</svg>

<style>
	svg {
		flex: none;
	}
</style>
