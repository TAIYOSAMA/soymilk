<script lang="ts">
	import type { HighlightView, PassageView } from '#lib/types.ts';

	type Evidence = { number: number; start: number; end: number };

	let {
		passage,
		checked,
		isMarked,
		glossOf,
		evidence,
		onToggle,
		onGloss
	}: {
		passage: PassageView;
		checked: boolean;
		isMarked: (i: number) => boolean;
		glossOf: (i: number) => HighlightView | undefined;
		/** 本文に印を付ける根拠の文 */
		evidence: Evidence[];
		/** 答え合わせの前: ハイライトの付け外し */
		onToggle: (i: number) => void;
		/** 答え合わせのあと: 新しい単語の意味を調べる。失敗したら false */
		onGloss: (i: number) => Promise<boolean>;
	} = $props();

	// 吹き出しを出している単語の position
	let open = $state<number | null>(null);

	const inEvidence = (i: number) => evidence.some((e) => e.start <= i && i <= e.end);
	// 根拠の文の最後のトークンのあとに付ける「Q4」のバッジ
	const badgesAfter = (i: number) => evidence.filter((e) => e.end === i).map((e) => e.number);

	async function tap(i: number) {
		if (!checked) return onToggle(i);
		if (open === i) {
			open = null;
			return;
		}
		open = i;
		if (!glossOf(i) && !(await onGloss(i)) && open === i) open = null;
	}

	/** 吹き出しが本文の枠からはみ出さないように左右をずらす */
	function clamp(el: HTMLElement) {
		const frame = el.closest('.pane')?.getBoundingClientRect() ?? {
			left: 0,
			right: document.documentElement.clientWidth
		};
		const r = el.getBoundingClientRect();
		const margin = 8;
		let shift = 0;
		if (r.right > frame.right - margin) shift = frame.right - margin - r.right;
		if (r.left + shift < frame.left + margin) shift = frame.left + margin - r.left;
		el.style.translate = `${shift}px 0`;
	}
</script>

<svelte:window
	onclick={(e) => {
		if (!(e.target as Element).closest('.word')) open = null;
	}}
/>

<article>
	<p class="topic">{passage.topic}</p>
	<h1>{passage.title}</h1>

	{#each passage.paragraphs as tokens, pi (pi)}
		<!-- 単語・空白・記号を1つずつ並べるので、タグのあいだに空白や改行を入れない (入れると本文に余計な空白が出る) -->
		<!-- prettier-ignore -->
		<p class="paragraph">{#each tokens as t (t.i)}{#if t.isWord}<span class="anchor"><span
			role="button"
			tabindex="0"
			data-i={t.i}
			class={['word', isMarked(t.i) && 'marked', inEvidence(t.i) && 'ev']}
			aria-pressed={checked ? undefined : isMarked(t.i)}
			aria-expanded={checked ? open === t.i : undefined}
			onclick={() => tap(t.i)}
			onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tap(t.i))}>{t.text}</span>{#if open === t.i}<span
			role="tooltip" class="pop" {@attach clamp}><strong>{glossOf(t.i)?.lemma ?? t.text}</strong><span
			lang="ja">{glossOf(t.i)?.meaningJa ?? '…'}</span></span>{/if}</span>{:else if inEvidence(t.i)}<span
			class="ev" data-i={t.i}>{t.text}</span>{:else}{t.text}{/if}{#each badgesAfter(t.i) as n (n)}<span
			class="badge">Q{n}</span>{/each}{/each}</p>
	{/each}
</article>

<style>
	article {
		max-width: 42rem;
		margin: 0 auto;
	}
	.topic {
		margin: 0 0 6px;
		font-size: 13px;
		color: var(--muted);
	}
	h1 {
		margin: 0 0 20px;
		font-size: 26px;
		line-height: 1.3;
	}
	.paragraph {
		margin: 0 0 20px;
		font-size: 1.25rem;
		line-height: 1.85;
	}
	.anchor {
		position: relative;
	}
	/* <button> だと文字と違う高さの箱になり、印がガタガタになるので <span role="button"> にしている */
	.word {
		cursor: pointer;
		border-radius: 0.2em;
		-webkit-tap-highlight-color: transparent;
	}
	/* 根拠の文は単語と空白を1つずつ塗るので、角を丸めず、上下だけ padding で広げる */
	.ev {
		background: var(--ev);
		border-radius: 0;
		padding: 0.15em 0;
	}
	.word.marked {
		background: var(--mark);
		box-shadow: 0 0 0 0.12em var(--mark);
	}
	.word:focus {
		outline: none;
	}
	.word:focus-visible {
		outline: 2px solid var(--accent);
	}
	.badge {
		margin-left: 8px;
		padding: 2px 8px;
		border-radius: 6px;
		background: var(--ev);
		color: var(--ok);
		font-size: 13px;
		font-weight: 600;
		vertical-align: 3px;
		white-space: nowrap;
	}
	.pop {
		position: absolute;
		left: -10px;
		top: calc(100% + 10px);
		z-index: 2;
		width: max-content;
		max-width: 16rem;
		padding: 10px 14px;
		border-radius: 10px;
		background: var(--pop);
		box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35);
		font-size: 15px;
		line-height: 1.5;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.pop strong {
		font-size: 16px;
	}
</style>
