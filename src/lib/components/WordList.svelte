<script lang="ts">
	import type { HighlightView } from '#lib/types.ts';

	let { highlights }: { highlights: HighlightView[] } = $props();

	// 意味が出ている単語を本文の順に
	const words = $derived(
		highlights
			.filter((h) => h.meaningJa)
			.toSorted((a, b) => a.position - b.position)
			.map((h) => ({ ...h, parts: splitSentence(h.sentence, h.surface) }))
	);

	/** 例文の中の単語を太字にするため、前・単語・後に分ける */
	function splitSentence(sentence: string, word: string): [string, string, string] {
		const at = sentence.indexOf(word);
		if (at < 0) return [sentence, '', ''];
		return [sentence.slice(0, at), word, sentence.slice(at + word.length)];
	}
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
		font-size: 18px;
	}
	.count {
		font-size: 13px;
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
		font-size: 19px;
		font-weight: 700;
	}
	.surface {
		font-size: 15px;
		font-weight: 400;
		color: var(--muted);
	}
	.meaning {
		font-size: 16px;
	}
	.example {
		font-size: 14px;
		line-height: 1.6;
		color: var(--muted);
	}
	.example strong {
		color: var(--fg);
	}
</style>
