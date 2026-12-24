<script lang="ts">
	import ActivityCalendar from '#lib/components/ActivityCalendar.svelte';
	import ActivityTrends from '#lib/components/ActivityTrends.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const a = $derived(data.activity);
	const days = (n: number) => (n === 1 ? 'day' : 'days');
</script>

<svelte:head>
	<title>Activity · soymilk</title>
</svelte:head>

<div class="activity">
	<div class="inner">
		<h1>Activity</h1>
		<div class="tiles">
			<div class="tile">
				<span class="label">Current streak</span>
				<span class="value">
					{a.currentStreak}<span class="unit">{days(a.currentStreak)}</span>
				</span>
			</div>
			<div class="tile">
				<span class="label">Longest streak</span>
				<span class="value">
					{a.longestStreak}<span class="unit">{days(a.longestStreak)}</span>
				</span>
			</div>
			<div class="tile">
				<span class="label">Passages</span>
				<span class="value">{a.passages.toLocaleString('en-US')}</span>
			</div>
			<div class="tile">
				<span class="label">Words</span>
				<span class="value">{a.words.toLocaleString('en-US')}</span>
			</div>
		</div>
		<ActivityCalendar weeks={a.weeks} />
		<ActivityTrends recent={a.recent} />
	</div>
</div>

<style>
	.inner {
		max-width: 900px;
		margin: 0 auto;
		padding: 24px 16px 32px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	h1 {
		margin: 0;
		font-size: 2.125rem;
		line-height: 1.15;
		letter-spacing: -0.011em;
	}
	.tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.tile {
		padding: 16px 20px;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		background: var(--card);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.label {
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.value {
		font-size: 1.75rem;
		font-weight: 600;
		line-height: 1.14;
	}
	.unit {
		margin-left: 4px;
		font-size: 0.875rem;
		font-weight: 400;
		color: var(--muted);
	}
	@media (min-width: 700px) {
		.tiles {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	/* 横向きの 2 列の画面: この画面だけでスクロールする */
	@media (orientation: landscape) and (min-width: 900px) {
		.activity {
			flex: 1;
			min-height: 0;
			overflow-y: auto;
		}
		.inner {
			padding: 24px 32px 32px;
		}
	}
</style>
