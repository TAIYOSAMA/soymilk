<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import Header from '#lib/components/Header.svelte';
	import Reader from '#lib/components/Reader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>soymilk</title>
</svelte:head>

<div class="app">
	<Header progress={data.progress} />

	{#if data.passage}
		<!-- 別の英文になったときと、答え合わせのあとに作り直す -->
		{#key `${data.passage.id}-${data.passage.status}`}
			<Reader passage={data.passage} />
		{/key}
	{:else if data.generating}
		{#await data.generating}
			<p class="status">Generating…</p>
		{:then passage}
			{#key passage.id}
				<Reader {passage} />
			{/key}
		{:catch}
			<div class="status">
				<p>Couldn't generate a passage.</p>
				<button type="button" class="retry" onclick={() => refreshAll()}>Retry</button>
			</div>
		{/await}
	{/if}
</div>

<style>
	@media (orientation: landscape) and (min-width: 900px) {
		.app {
			height: 100dvh;
			display: flex;
			flex-direction: column;
		}
	}
	.status {
		margin: 30vh 0 0;
		text-align: center;
		color: var(--muted);
	}
	.retry {
		padding: 10px 24px;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: transparent;
		cursor: pointer;
	}
</style>
