<script lang="ts">
	import type { Progress } from '#lib/types.ts';

	let { progress }: { progress: Progress } = $props();
</script>

<header>
	<div class="progress" aria-label="{progress.done} of {progress.quota}">
		<div class="bars" aria-hidden="true">
			{#each { length: progress.quota }, i (i)}
				<span class={['bar', i < progress.done && 'done']}></span>
			{/each}
		</div>
		<span class="count">{progress.done}/{progress.quota}</span>
	</div>
</header>

<style>
	header {
		position: sticky;
		top: 0;
		z-index: 3;
		flex: none;
		height: 56px;
		display: flex;
		align-items: center;
		padding: 0 20px;
		border-bottom: 1px solid var(--line);
		background: var(--bg);
	}
	.progress {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.bars {
		display: flex;
		gap: 3px;
	}
	.bar {
		width: 16px;
		height: 6px;
		border-radius: 3px;
		background: var(--line);
	}
	.bar.done {
		background: var(--accent);
	}
	.count {
		font-size: 13px;
		font-weight: 600;
	}
</style>
