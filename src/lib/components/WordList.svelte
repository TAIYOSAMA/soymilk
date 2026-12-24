<script lang="ts">
	import { splitAround } from '#lib/text.ts';
	import type { HighlightView } from '#lib/types.ts';

	let { highlights }: { highlights: HighlightView[] } = $props();

	// 意味が出ている単語を本文の順に
	const words = $derived(
		highlights
			.filter((h) => h.meaningJa)
			.toSorted((a, b) => a.position - b.position)
			.map((h) => ({ ...h, parts: splitAround(h.sentence, h.surface) }))
	);
</script>

{#if words.length > 0}
	<section>
		<h2>Words <span class="count">{words.length}</span></h2>
		<ul>
			{#each words as w (w.position)}
				<li>
					<p class="headword">
						{w.lemma ?? w.surface}
						{#if w.lemma && w.lemma.toLowerCase() !== w.surface.toLowerCase()}
							<span class="surface">({w.surface})</span>
						{/if}
					</p>
					<p class="meaning" lang="ja">{w.meaningJa}</p>
					<p class="example">{w.parts[0]}<strong>{w.parts[1]}</strong>{w.parts[2]}</p>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	h2 {
		margin: 8px 0 4px;
		font-size: 1.3125rem;
		letter-spacing: 0.011em;
	}
	.count {
		font-size: 0.8125rem;
		color: var(--muted);
		font-weight: 400;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		padding: 14px 0;
		border-bottom: 1px solid var(--line);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	p {
		margin: 0;
	}
	.headword {
		font-size: 1.1875rem;
		font-weight: 600;
	}
	.surface {
		font-size: 0.9375rem;
		font-weight: 400;
		color: var(--muted);
	}
	.meaning {
		font-size: 1rem;
	}
	.example {
		font-size: 0.875rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.example strong {
		color: var(--fg);
	}
</style>
