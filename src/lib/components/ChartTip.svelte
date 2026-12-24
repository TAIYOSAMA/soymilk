<script lang="ts">
	import type { Tip } from '#lib/tip.svelte.ts';

	// グラフの吹き出し。項目の上に出し、カードの外にはみ出さないよう左右を寄せる
	let { tip }: { tip: Tip } = $props();

	const GAP = 8;
	const EDGE = 4;

	function place(node: HTMLElement) {
		const { x, y, width } = tip;
		void tip.content; // 中身が変わると幅も変わる
		const w = node.offsetWidth;
		node.style.left = `${Math.max(EDGE, Math.min(x - w / 2, width - w - EDGE))}px`;
		node.style.top = `${y - GAP}px`;
	}
</script>

{#if tip.content}
	<div class="tip" role="tooltip" {@attach place}>
		<span class="line">
			<b>{tip.content.main}</b>{tip.content.sub ? ` ${tip.content.sub}` : ''}
		</span>
		{#if tip.content.note}<span class="note">{tip.content.note}</span>{/if}
	</div>
{/if}

<style>
	.tip {
		position: absolute;
		z-index: 5;
		translate: 0 -100%;
		max-width: min(16rem, calc(100% - 8px));
		padding: 6px 10px;
		border-radius: var(--r-sm);
		background: var(--fg);
		color: var(--bg);
		font-size: 0.8125rem;
		line-height: 1.35;
		pointer-events: none;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.line {
		white-space: nowrap;
	}
	.note {
		opacity: 0.75;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
