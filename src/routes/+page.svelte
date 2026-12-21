<script lang="ts">
	import Reader from '#lib/Reader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>soymilk</title>
</svelte:head>

<main>
	{#if data.passage}
		<Reader passage={data.passage} />
	{:else if data.generating}
		{#await data.generating}
			<p class="status">今日の英文を作っています…（30秒くらいかかります）</p>
		{:then passage}
			<Reader {passage} />
		{:catch}
			<p class="status">英文を作れませんでした。</p>
			<button type="button" onclick={() => location.reload()}>もう一度試す</button>
		{/await}
	{/if}
</main>

<style>
	.status {
		margin-top: 30vh;
		text-align: center;
		color: var(--muted);
	}
</style>
