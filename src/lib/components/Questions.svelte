<script lang="ts">
	import { refreshAll } from '$app/navigation';
	import { post } from '#lib/api.ts';
	import type { QuestionView } from '#lib/types.ts';

	let {
		passageId,
		questions,
		onError
	}: { passageId: number; questions: QuestionView[]; onError: (message: string) => void } =
		$props();

	// 画面で選んでいる答えと、サーバーに保存できた答え
	// svelte-ignore state_referenced_locally
	let chosen = $state(questions.map((q) => q.chosen));
	// svelte-ignore state_referenced_locally
	const saved = questions.map((q) => q.chosen);
	// 保存は1つずつ順番に送る (Check はこれが終わってから)
	let saving: Promise<unknown> = Promise.resolve();
	let checking = $state(false);

	const allAnswered = $derived(chosen.every((c) => c !== null));

	function choose(qi: number, choice: number) {
		chosen[qi] = choice;
		saving = saving.then(() =>
			post('/api/answers', { passageId, number: questions[qi].number, choice })
				.then(() => (saved[qi] = choice))
				.catch(() => {
					chosen[qi] = saved[qi];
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

<section>
	<h2>Questions</h2>
	{#each questions as q, qi (q.number)}
		<fieldset>
			<legend><span class="n">{q.number}.</span> {q.question}</legend>
			{#each q.choices as c, ci (ci)}
				<label class={['choice', chosen[qi] === ci && 'selected']}>
					<input
						type="radio"
						name="q{q.number}"
						checked={chosen[qi] === ci}
						disabled={checking}
						onchange={() => choose(qi, ci)}
					/>
					<span>{c}</span>
				</label>
			{/each}
		</fieldset>
	{/each}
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
		font-size: 18px;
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
		font-size: 16px;
		line-height: 1.55;
		font-weight: 600;
	}
	.n {
		color: var(--muted);
	}
	.choice {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 10px 14px;
		min-height: 48px;
		box-sizing: border-box;
		border-radius: 10px;
		border: 1px solid var(--line);
		font-size: 16px;
		line-height: 1.45;
		cursor: pointer;
	}
	.choice.selected {
		border-color: var(--accent);
		background: var(--ok-bg);
	}
	input {
		accent-color: var(--accent);
		width: 18px;
		height: 18px;
		margin: 0;
		flex: none;
	}
</style>
