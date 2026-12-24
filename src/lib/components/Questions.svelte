<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { post } from '#lib/api.ts';
	import { splitAround } from '#lib/text.ts';
	import type { QuestionView, WordQuestionView } from '#lib/types.ts';

	let {
		passageId,
		questions,
		wordQuestions,
		onError
	}: {
		passageId: number;
		questions: QuestionView[];
		wordQuestions: WordQuestionView[];
		onError: (message: string) => void;
	} = $props();

	type Kind = 'reading' | 'word';
	// 単語テストの「わからない」の番号 (サーバーの DONT_KNOW と同じ)
	const DONT_KNOW = 4;

	// 画面で選んでいる答えと、サーバーに保存できた答え
	// svelte-ignore state_referenced_locally
	const chosen = $state({
		reading: questions.map((q) => q.chosen),
		word: wordQuestions.map((q) => q.chosen)
	});
	// svelte-ignore state_referenced_locally
	const saved = { reading: [...chosen.reading], word: [...chosen.word] };
	// 保存は1つずつ順番に送る (Check はこれが終わってから)
	let saving: Promise<unknown> = Promise.resolve();
	let checking = $state(false);

	// 単語テストの文を、単語の前・単語・後に分けたもの (単語を太字にするため)
	// svelte-ignore state_referenced_locally
	const sentences = wordQuestions.map((w) => splitAround(w.sentence, w.surface));

	const allAnswered = $derived([...chosen.reading, ...chosen.word].every((c) => c !== null));

	function choose(kind: Kind, index: number, number: number, choice: number) {
		chosen[kind][index] = choice;
		saving = saving.then(() =>
			post('/api/answers', { passageId, kind, number, choice })
				.then(() => (saved[kind][index] = choice))
				.catch(() => {
					chosen[kind][index] = saved[kind][index];
					onError("Couldn't save.");
				})
		);
	}

	async function check() {
		checking = true;
		try {
			await saving;
			await post('/api/check', { passageId });
			await refreshAll();
		} catch {
			onError("Couldn't check. Try again.");
			checking = false;
		}
	}
</script>

{#snippet choice(kind: Kind, index: number, number: number, value: number, label: string)}
	<label class={['choice', chosen[kind][index] === value && 'selected']}>
		<input
			type="radio"
			name="{kind}-{number}"
			checked={chosen[kind][index] === value}
			disabled={checking}
			onchange={() => choose(kind, index, number, value)}
		/>
		<span lang={kind === 'word' && value !== DONT_KNOW ? 'ja' : undefined}>{label}</span>
	</label>
{/snippet}

<section>
	<h2>Questions</h2>
	{#each questions as q, qi (q.number)}
		<fieldset>
			<legend><span class="n">{q.number}.</span> {q.question}</legend>
			{#each q.choices as c, ci (ci)}
				{@render choice('reading', qi, q.number, ci, c)}
			{/each}
		</fieldset>
	{/each}

	{#if wordQuestions.length > 0}
		<h2>Vocabulary</h2>
		{#each wordQuestions as w, wi (w.number)}
			<fieldset>
				<legend class="sentence">
					{sentences[wi][0]}<strong>{sentences[wi][1]}</strong>{sentences[wi][2]}
				</legend>
				{#each w.choices as c, ci (ci)}
					{@render choice('word', wi, w.number, ci, c)}
				{/each}
				{@render choice('word', wi, w.number, DONT_KNOW, "I don't know")}
			</fieldset>
		{/each}
	{/if}

	<button type="button" class="primary" disabled={!allAnswered || checking} onclick={check}>
		{checking ? 'Checking…' : 'Check'}
	</button>
</section>

<style>
	section {
		display: flex;
		flex-direction: column;
		gap: 26px;
	}
	h2 {
		margin: 0;
		font-size: 1.3125rem;
		letter-spacing: 0.011em;
	}
	fieldset {
		margin: 0;
		padding: 0;
		border: none;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	legend {
		padding: 0;
		margin-bottom: 8px;
		font-size: 1.0625rem;
		line-height: 1.5;
		font-weight: 600;
	}
	.n {
		color: var(--muted);
	}
	.sentence {
		font-weight: 400;
	}
	.sentence strong {
		font-weight: 600;
	}
	.choice {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 10px 14px;
		min-height: 48px;
		box-sizing: border-box;
		border-radius: var(--r-md);
		border: 1px solid var(--line);
		font-size: 1.0625rem;
		line-height: 1.47;
		cursor: pointer;
	}
	/* 選んだ選択肢は枠を 2px にする (box-shadow で足して、高さを変えない) */
	.choice.selected {
		border-color: var(--on);
		box-shadow: inset 0 0 0 1px var(--on);
		background: var(--on-bg);
	}
	input {
		accent-color: var(--on);
		width: 18px;
		height: 18px;
		margin: 0;
		flex: none;
	}
</style>
