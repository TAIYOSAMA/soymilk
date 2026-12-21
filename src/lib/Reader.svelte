<script lang="ts">
	import { SvelteSet } from 'svelte/reactivity';
	import type { HighlightView, PassageView } from '#lib/types.ts';

	let { passage }: { passage: PassageView } = $props();

	// タップした単語の position。SvelteSet は中身が変わると画面も更新される Set。
	// passage は日ごとに別のコンポーネントとして作り直すので、最初の値だけ使えばよい。
	// svelte-ignore state_referenced_locally
	const marked = new SvelteSet(passage.highlights.map((h) => h.position));

	// 答え合わせの結果
	// svelte-ignore state_referenced_locally
	let results = $state<HighlightView[]>(passage.highlights.filter((h) => h.meaningJa));
	let checking = $state(false);
	let message = $state('');

	// 結果のうち、今もハイライトされている単語だけ表示する (例文は単語を太字にするため3つに分ける)
	const shown = $derived(
		results
			.filter((r) => marked.has(r.position))
			.map((r) => ({ ...r, parts: splitSentence(r.sentence, r.surface) }))
	);
	// ハイライトしたのにまだ意味が出ていない単語の数
	const unchecked = $derived(
		[...marked].filter((p) => !results.some((r) => r.position === p)).length
	);

	async function toggle(position: number) {
		// 先に画面を変えてからサーバーに送る (失敗したら元に戻す)
		const wasMarked = marked.has(position);
		if (wasMarked) marked.delete(position);
		else marked.add(position);
		message = '';

		try {
			const res = await fetch('/api/highlights', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ passageId: passage.id, position })
			});
			if (!res.ok) throw new Error(await res.text());
			const { highlighted } = await res.json();
			if (highlighted) marked.add(position);
			else marked.delete(position);
		} catch {
			if (wasMarked) marked.add(position);
			else marked.delete(position);
			message = '保存できませんでした。通信を確認してもう一度タップしてください。';
		}
	}

	async function check() {
		checking = true;
		message = '';
		try {
			const res = await fetch('/api/check', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ passageId: passage.id })
			});
			if (!res.ok) throw new Error(await res.text());
			results = (await res.json()).highlights;
			if (results.length === 0) message = 'わからない単語はありませんでした。';
		} catch {
			message = '答え合わせに失敗しました。もう一度押してください。';
		} finally {
			checking = false;
		}
	}

	/** 例文の中の単語を太字にするため、前・単語・後に分ける */
	function splitSentence(sentence: string, word: string): [string, string, string] {
		const at = sentence.indexOf(word);
		if (at < 0) return [sentence, '', ''];
		return [sentence.slice(0, at), word, sentence.slice(at + word.length)];
	}
</script>

<article lang="en">
	<p class="meta">{passage.date} · {passage.topic}</p>
	<h1>{passage.title}</h1>

	{#each passage.paragraphs as tokens, pi (pi)}
		<p>
			{#each tokens as t (t.i)}
				{#if t.isWord}
					<button
						type="button"
						class={['word', marked.has(t.i) && 'marked']}
						aria-pressed={marked.has(t.i)}
						onclick={() => toggle(t.i)}
					>
						{t.text}
					</button>
				{:else}{t.text}{/if}
			{/each}
		</p>
	{/each}
</article>

<div class="actions">
	<button type="button" class="check" onclick={check} disabled={checking || unchecked === 0}>
		{#if checking}
			調べています…
		{:else if unchecked > 0}
			答え合わせ（{unchecked}語）
		{:else}
			わからない単語をタップ
		{/if}
	</button>
	{#if message}<p class="message">{message}</p>{/if}
</div>

{#if shown.length > 0}
	<section class="results">
		<h2>わからなかった単語</h2>
		<ul>
			{#each shown as r (r.position)}
				<li>
					<p class="headword">
						<span lang="en">{r.lemma ?? r.surface}</span>
						{#if r.lemma && r.lemma.toLowerCase() !== r.surface.toLowerCase()}
							<span class="surface" lang="en">({r.surface})</span>
						{/if}
					</p>
					<p class="meaning">{r.meaningJa}</p>
					<p class="example" lang="en">{r.parts[0]}<strong>{r.parts[1]}</strong>{r.parts[2]}</p>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	article p {
		font-size: 1.3rem;
		line-height: 1.9;
		margin: 0 0 1.2em;
	}
	.meta {
		color: var(--muted);
		font-size: 0.9rem !important;
		margin: 0 0 0.3em !important;
	}
	h1 {
		font-size: 1.6rem;
		line-height: 1.3;
		margin: 0 0 1em;
	}
	.word {
		all: unset;
		cursor: pointer;
		border-radius: 0.2em;
		-webkit-tap-highlight-color: transparent;
	}
	.word.marked {
		background: var(--mark);
		box-shadow: 0 0 0 0.12em var(--mark);
	}
	.actions {
		margin: 2rem 0;
		text-align: center;
	}
	.check {
		font: inherit;
		font-size: 1.1rem;
		width: 100%;
		padding: 0.9em;
		border: none;
		border-radius: 0.6em;
		background: var(--accent);
		color: white;
	}
	.check:disabled {
		background: var(--muted);
		opacity: 0.6;
	}
	.message {
		color: var(--muted);
	}
	.results h2 {
		font-size: 1.2rem;
	}
	.results ul {
		list-style: none;
		padding: 0;
		margin: 0;
	}
	.results li {
		padding: 0.9em 0;
		border-top: 1px solid var(--line);
	}
	.results p {
		margin: 0.2em 0;
	}
	.headword {
		font-size: 1.25rem;
		font-weight: bold;
	}
	.surface {
		font-weight: normal;
		color: var(--muted);
		font-size: 1rem;
	}
	.meaning {
		font-size: 1.1rem;
	}
	.example {
		color: var(--muted);
		line-height: 1.6;
	}
</style>
