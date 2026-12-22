<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import { refreshAll } from '$app/navigation';
	import { del, post } from '#lib/api.ts';
	import type { HighlightView, PassageView } from '#lib/types.ts';
	import PassageText from './PassageText.svelte';
	import Questions from './Questions.svelte';
	import ReadAloud from './ReadAloud.svelte';
	import Results from './Results.svelte';
	import WordList from './WordList.svelte';

	// passage が変わったら (別の英文・答え合わせのあと) 呼ぶ側の {#key} で作り直すので、
	// ここでは最初の値だけ使えばよい。
	let { passage }: { passage: PassageView } = $props();

	// svelte-ignore state_referenced_locally
	const checked = passage.status === 'checked';
	// svelte-ignore state_referenced_locally
	const highlights = $state<HighlightView[]>(passage.highlights);
	// 解説を開いている問題。最初は間違えた問題だけ開く
	// svelte-ignore state_referenced_locally
	const open = new SvelteSet(
		passage.questions.filter((q) => q.result && q.chosen !== q.result.answer).map((q) => q.number)
	);
	// 開いている問題の根拠の文
	const evidence = $derived(
		passage.questions.flatMap((q) =>
			open.has(q.number) && q.result?.evidence ? [{ number: q.number, ...q.result.evidence }] : []
		)
	);

	let message = $state('');
	let timer: ReturnType<typeof setTimeout> | undefined;
	function notify(text: string) {
		message = text;
		clearTimeout(timer);
		timer = setTimeout(() => (message = ''), 3000);
	}

	/** 答え合わせのあと: 新しくタップした単語の意味を調べる */
	async function gloss(i: number): Promise<boolean> {
		try {
			const r = await post<{ highlight?: HighlightView }>('/api/highlights', {
				passageId: passage.id,
				position: i
			});
			if (r.highlight) {
				const at = highlights.findIndex((h) => h.position === i);
				if (at >= 0) highlights[at] = r.highlight;
				else highlights.push(r.highlight);
			}
			if (!r.highlight?.meaningJa) throw new Error('no gloss');
			return true;
		} catch {
			notify("Couldn't look it up.");
			return false;
		}
	}

	/** わからなかった単語から外す */
	async function remove(i: number): Promise<boolean> {
		try {
			await del('/api/highlights', { passageId: passage.id, position: i });
			const at = highlights.findIndex((h) => h.position === i);
			if (at >= 0) highlights.splice(at, 1);
			return true;
		} catch {
			notify("Couldn't remove.");
			return false;
		}
	}

	function scrollToEvidence(start: number) {
		document
			.querySelector(`[data-i="${start}"]`)
			?.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}

	let leaving = $state(false);
	async function next() {
		leaving = true;
		try {
			await post('/api/next', { passageId: passage.id });
			await refreshAll();
		} catch {
			notify("Couldn't move on. Try again.");
			leaving = false;
		}
	}
</script>

<div class="reader">
	<div class="pane text">
		<PassageText
			{passage}
			{checked}
			{evidence}
			isMarked={(i) => highlights.some((h) => h.position === i)}
			glossOf={(i) => highlights.find((h) => h.position === i && h.meaningJa)}
			onGloss={gloss}
			onRemove={remove}
		/>
	</div>

	<div class="pane side">
		{#if checked}
			<Results
				questions={passage.questions}
				wordQuestions={passage.wordQuestions}
				score={passage.score ?? 0}
				{open}
				onEvidence={scrollToEvidence}
			/>
			<WordList {highlights} />
			<ReadAloud
				passageId={passage.id}
				paragraphs={passage.paragraphs}
				aloud={passage.aloud}
				isMarked={(i) => highlights.some((h) => h.position === i)}
			/>
			<button type="button" class="primary" disabled={leaving} onclick={next}>Next</button>
		{:else}
			<Questions
				passageId={passage.id}
				questions={passage.questions}
				wordQuestions={passage.wordQuestions}
				onError={notify}
			/>
		{/if}
	</div>
</div>

{#if message}
	<p class="toast" role="status">{message}</p>
{/if}

<style>
	.pane {
		padding: 24px 20px 32px;
	}
	.side {
		border-top: 1px solid var(--line);
		display: flex;
		flex-direction: column;
		gap: 28px;
		max-width: 42rem;
		margin: 0 auto;
		padding-bottom: calc(32px + env(safe-area-inset-bottom));
	}
	/* 横向きで幅が広いとき (iPad の横向き・PC): 左に本文、右に問題の2列。左右は別々にスクロール */
	@media (orientation: landscape) and (min-width: 900px) {
		.reader {
			flex: 1;
			min-height: 0;
			display: grid;
			grid-template-columns: minmax(0, 1fr) 500px;
		}
		.pane {
			overflow-y: auto;
		}
		.text {
			padding: 30px 48px;
		}
		.side {
			margin: 0;
			max-width: none;
			padding: 28px 32px;
			border-top: none;
			border-left: 1px solid var(--line);
			background: var(--card);
		}
	}
	.toast {
		position: fixed;
		left: 50%;
		bottom: calc(24px + env(safe-area-inset-bottom));
		translate: -50% 0;
		z-index: 10;
		margin: 0;
		padding: 10px 18px;
		border-radius: 10px;
		background: var(--fg);
		color: var(--bg);
		font-size: 15px;
	}
</style>
