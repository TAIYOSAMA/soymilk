<script lang="ts">
	import type { HighlightView, PassageView } from '#lib/types.ts';
	import Icon from './Icon.svelte';

	type Evidence = { number: number; start: number; end: number };

	let {
		passage,
		checked,
		isMarked,
		glossOf,
		evidence,
		onGloss,
		onRemove
	}: {
		passage: PassageView;
		checked: boolean;
		isMarked: (i: number) => boolean;
		glossOf: (i: number) => HighlightView | undefined;
		/** 本文に印を付ける根拠の文 */
		evidence: Evidence[];
		/** 新しくタップした単語の意味を調べる。失敗したら false */
		onGloss: (i: number) => Promise<boolean>;
		/** わからなかった単語から外す。失敗したら false */
		onRemove: (i: number) => Promise<boolean>;
	} = $props();

	// 吹き出しを出している単語の position
	let open = $state<number | null>(null);

	const inEvidence = (i: number) => evidence.some((e) => e.start <= i && i <= e.end);
	// 根拠の文の最後のトークンのあとに付ける「Q4」のバッジ
	const badgesAfter = (i: number) => evidence.filter((e) => e.end === i).map((e) => e.number);

	// 単語をタップできるのは答え合わせのあとだけ (読んでいる間は本番と同じく読むことに集中する)
	async function tap(i: number) {
		if (open === i) {
			open = null;
			return;
		}
		open = i;
		if (!glossOf(i) && !(await onGloss(i)) && open === i) open = null;
	}

	async function remove(i: number) {
		if (await onRemove(i)) open = null;
	}

	/**
	 * 吹き出しが見えている範囲からはみ出さないようにする。
	 * 下に入りきらなければ単語の上に出し、左右にはみ出すならずらす。
	 * 意味を調べ終わって中身が変わったら測り直すので、中身を引数に取る。
	 */
	function place(content: unknown) {
		return (el: HTMLElement) => {
			void content;
			el.style.translate = '';
			el.style.top = '';
			el.style.bottom = '';
			// 見えている範囲 = 本文の枠 (2列のときはスクロールする枠) と画面の重なり。
			// 縦長の画面では、下に固定したタブの上まで
			const pane = el.closest('.pane')?.getBoundingClientRect();
			const view = document.documentElement;
			const tabs = document.querySelector<HTMLElement>('[data-tabs]');
			const tabsTop =
				tabs && getComputedStyle(tabs).position === 'fixed'
					? tabs.getBoundingClientRect().top
					: Infinity;
			const frame = {
				left: Math.max(pane?.left ?? 0, 0),
				right: Math.min(pane?.right ?? Infinity, view.clientWidth),
				bottom: Math.min(pane?.bottom ?? Infinity, window.innerHeight, tabsTop)
			};
			const margin = 8;
			if (el.getBoundingClientRect().bottom > frame.bottom - margin) {
				el.style.top = 'auto';
				el.style.bottom = 'calc(100% + 10px)';
			}
			const r = el.getBoundingClientRect();
			let shift = 0;
			if (r.right > frame.right - margin) shift = frame.right - margin - r.right;
			if (r.left + shift < frame.left + margin) shift = frame.left + margin - r.left;
			el.style.translate = `${shift}px 0`;
		};
	}
</script>

<svelte:window
	onclick={(e) => {
		if (!(e.target as Element).closest('.word, .pop')) open = null;
	}}
/>

<article>
	<p class="topic">{passage.topic}</p>
	<h1>{passage.title}</h1>

	{#each passage.paragraphs as tokens, pi (pi)}
		<!-- 単語・空白・記号を1つずつ並べるので、タグのあいだに空白や改行を入れない (入れると本文に余計な空白が出る) -->
		<!-- prettier-ignore -->
		<p class="paragraph">{#each tokens as t (t.i)}{#if t.isWord && checked}<span class="anchor"><span
			role="button"
			tabindex="0"
			data-i={t.i}
			class={['word', isMarked(t.i) && 'marked', inEvidence(t.i) && 'ev']}
			aria-expanded={open === t.i}
			onclick={() => tap(t.i)}
			onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tap(t.i))}>{t.text}</span>{#if open === t.i}<span
			role="dialog" class="pop" {@attach place(glossOf(t.i)?.meaningJa)}><strong>{glossOf(t.i)?.lemma ?? t.text}</strong><span
			lang="ja">{glossOf(t.i)?.meaningJa ?? '…'}</span>{#if glossOf(t.i)}<button
			type="button" class="remove" aria-label="Remove" onclick={() => remove(t.i)}><Icon
			name="close" size={16} /></button>{/if}</span>{/if}</span>{:else if inEvidence(t.i)}<span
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
		font-size: 0.8125rem;
		color: var(--muted);
	}
	h1 {
		margin: 0 0 20px;
		font-size: 1.75rem;
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: -0.01em;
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
		/* 背景を塗ると文の構造が取りづらくなるので、文字の色だけ変える */
		color: var(--mark);
	}
	.word:focus {
		outline: none;
	}
	.word:focus-visible {
		outline: 2px solid var(--focus);
	}
	.badge {
		margin-left: 8px;
		padding: 2px 8px;
		border-radius: var(--r-xs);
		background: var(--ev);
		color: var(--ok);
		font-size: 0.8125rem;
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
		padding: 10px 40px 10px 14px;
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		background: var(--pop);
		/* 本文の上に浮かぶので、これだけは影を付ける */
		box-shadow: 0 6px 24px light-dark(rgba(0, 0, 0, 0.12), rgba(0, 0, 0, 0.5));
		font-size: 0.9375rem;
		line-height: 1.5;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.pop strong {
		font-size: 1.0625rem;
		font-weight: 600;
	}
	/* 右上の ×: わからなかった単語から外す */
	.remove {
		position: absolute;
		top: 4px;
		right: 4px;
		width: 32px;
		height: 32px;
		display: flex;
		align-items: center;
		justify-content: center;
		border: none;
		border-radius: var(--r-sm);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
	}
</style>
