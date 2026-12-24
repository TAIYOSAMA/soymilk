<script lang="ts">
	import type { SvelteSet } from 'svelte/reactivity';
	import { TRAPS } from '#lib/traps.ts';
	import type { QuestionView, WordQuestionView } from '#lib/types.ts';
	import Icon from './Icon.svelte';

	let {
		questions,
		wordQuestions,
		score,
		open,
		onEvidence
	}: {
		questions: QuestionView[];
		wordQuestions: WordQuestionView[];
		score: number;
		/** 解説を開いている問題の番号 (開いている問題の根拠だけ本文に印を付ける) */
		open: SvelteSet<number>;
		onEvidence: (start: number) => void;
	} = $props();

	const wordScore = $derived(wordQuestions.filter((w) => w.chosen === w.result?.answer).length);
</script>

<section>
	<p class="score"><span class="big">{score}</span> / {questions.length}</p>

	{#each questions as q (q.number)}
		{#if q.result}
			{@render result(q, q.result)}
		{/if}
	{/each}
</section>

{#if wordQuestions.length > 0}
	<section>
		<h2>Vocabulary <span class="count">{wordScore} / {wordQuestions.length}</span></h2>
		<ul class="words">
			{#each wordQuestions as w (w.number)}
				{#if w.result}
					<li>
						{#if w.chosen === w.result.answer}
							<Icon name="correct" color="var(--ok)" />
						{:else}
							<Icon name="wrong" color="var(--ng)" />
						{/if}
						<span class="word">{w.lemma}</span>
						<span class="meaning" lang="ja">{w.choices[w.result.answer]}</span>
					</li>
				{/if}
			{/each}
		</ul>
	</section>
{/if}

{#snippet result(q: QuestionView, r: NonNullable<QuestionView['result']>)}
	<details
		class={q.chosen === r.answer ? 'ok' : 'ng'}
		bind:open={() => open.has(q.number), (v) => (v ? open.add(q.number) : open.delete(q.number))}
	>
		<summary>
			{#if q.chosen === r.answer}
				<Icon name="correct" color="var(--ok)" />
				<span class="label">Correct</span>
			{:else}
				<Icon name="wrong" color="var(--ng)" />
				<span class="label">Wrong</span>
			{/if}
			<span class="short">{q.number}. {q.question}</span>
			<span class="chevron"><Icon name="chevron" size={18} color="var(--muted)" /></span>
		</summary>

		<div class="body">
			<p class="question"><span class="n">{q.number}.</span> {q.question}</p>
			<ul class={['choices', r.notes && 'noted']}>
				{#each q.choices as c, ci (ci)}
					<li class={[ci === r.answer && 'answer', ci === q.chosen && ci !== r.answer && 'mine']}>
						<div class="row">
							<span>{c}</span>
							{#if ci === q.chosen && ci !== r.answer}
								<span class="tag">Your answer</span>
							{:else if ci === r.answer}
								<span class="tag">Answer</span>
							{/if}
						</div>
						{#if r.notes?.[ci]}
							<p class="why" lang="ja">
								{r.notes[ci].why}{#if r.notes[ci].trap}<span class="trap">
										{TRAPS[r.notes[ci].trap]}
									</span>{/if}
							</p>
						{/if}
					</li>
				{/each}
			</ul>
			<p class="explanation" lang="ja">{r.explanationJa}</p>
			{#if r.evidence}
				<button
					type="button"
					class="link"
					onclick={() => r.evidence && onEvidence(r.evidence.start)}
				>
					Evidence
				</button>
			{/if}
		</div>
	</details>
{/snippet}

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	h2 {
		margin: 0 0 4px;
		font-size: 1.3125rem;
		letter-spacing: 0.011em;
	}
	.count {
		font-size: 0.8125rem;
		color: var(--muted);
		font-weight: 400;
	}
	.words {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.words li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 0;
		border-bottom: 1px solid var(--line);
	}
	.words .word {
		font-weight: 600;
	}
	.words .meaning {
		flex: 1;
		min-width: 0;
		color: var(--muted);
	}
	.score {
		margin: 0 0 10px;
		font-size: 1.0625rem;
		color: var(--muted);
	}
	.big {
		font-size: 2.5rem;
		font-weight: 600;
		line-height: 1.1;
		color: var(--fg);
	}
	details {
		border: 1px solid var(--line);
		border-radius: var(--r-md);
	}
	details.ng[open] {
		border-color: var(--ng);
	}
	summary {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 50px;
		padding: 8px 14px;
		box-sizing: border-box;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.label {
		flex: none;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.ok .label {
		color: var(--ok);
	}
	.ng .label {
		color: var(--ng);
	}
	.short {
		flex: 1;
		min-width: 0;
		font-size: 0.9375rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	details[open] .short {
		visibility: hidden;
	}
	.chevron {
		display: flex;
		transition: rotate 0.15s;
	}
	details[open] .chevron {
		rotate: 90deg;
	}
	.body {
		padding: 0 16px 16px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.question {
		margin: 0;
		font-size: 1rem;
		line-height: 1.5;
		font-weight: 600;
	}
	.n {
		color: var(--muted);
	}
	.choices {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.choices li {
		padding: 9px 12px;
		border-radius: var(--r-sm);
		border: 1px solid transparent;
		font-size: 0.9375rem;
		color: var(--muted);
	}
	/* 選択肢ごとの説明があるときは、どの選択肢も読むので薄くしない */
	.noted li {
		color: var(--fg);
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.row > span:first-child {
		flex: 1;
	}
	.why {
		margin: 4px 0 0;
		font-size: 0.8125rem;
		line-height: 1.6;
		color: var(--muted);
	}
	.trap {
		display: inline-block;
		margin-left: 6px;
		padding: 0 6px;
		border: 1px solid var(--line);
		border-radius: var(--r-xs);
		font-size: 0.75rem;
		white-space: nowrap;
	}
	.choices .answer {
		border-color: var(--ok);
		background: var(--ok-bg);
		color: var(--fg);
	}
	.choices .mine {
		border-color: var(--ng);
		background: var(--ng-bg);
		color: var(--fg);
	}
	.tag {
		flex: none;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.answer .tag {
		color: var(--ok);
	}
	.mine .tag {
		color: var(--ng);
	}
	.explanation {
		margin: 0;
		font-size: 0.9375rem;
		line-height: 1.7;
	}
	.link {
		all: unset;
		align-self: flex-start;
		font-size: 0.875rem;
		color: var(--on);
		cursor: pointer;
	}
	/* 2列のときは本文が横に見えているので、根拠へ飛ぶリンクはいらない */
	@media (orientation: landscape) and (min-width: 900px) {
		.link {
			display: none;
		}
	}
</style>
