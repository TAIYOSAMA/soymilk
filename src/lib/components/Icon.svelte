<script lang="ts">
	// 線で描いたアイコン (絵文字は端末ごとに見た目が変わるので使わない)
	let {
		name,
		size = 20,
		color = 'currentColor',
		weight = 2.2
	}: {
		name:
			| 'correct'
			| 'wrong'
			| 'chevron'
			| 'close'
			| 'play'
			| 'stop'
			| 'read'
			| 'activity'
			| 'settings';
		size?: number;
		color?: string;
		/** 線の太さ */
		weight?: number;
	} = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke={color}
	stroke-width={weight}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'correct'}
		<circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 10" />
	{:else if name === 'wrong'}
		<circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" />
	{:else if name === 'play'}
		<path
			fill={color}
			stroke="none"
			d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"
		/>
	{:else if name === 'stop'}
		<rect fill={color} stroke="none" x="6" y="6" width="12" height="12" rx="2" />
	{:else if name === 'close'}
		<path d="M6 6l12 12M18 6 6 18" />
	{:else if name === 'read'}
		<path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
		<path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
	{:else if name === 'activity'}
		<path d="M18 20V10M12 20V4M6 20v-6" />
	{:else if name === 'settings'}
		<circle cx="12" cy="12" r="3" />
		<path
			d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
		/>
	{:else}
		<path d="m9 6 6 6-6 6" />
	{/if}
</svg>

<style>
	svg {
		flex: none;
	}
</style>
