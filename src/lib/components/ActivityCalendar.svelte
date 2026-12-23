<script lang="ts">
	import type { ActivityDay } from '#lib/types.ts';

	// 草のカレンダー (GitHub と同じ形)。マスを押すと、下にその日の本数が出る
	let { weeks }: { weeks: (ActivityDay | null)[][] } = $props();

	const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

	const yearCount = $derived(weeks.flat().reduce((n, d) => n + (d?.count ?? 0), 0));
	// 月の名前は、その月の 1 日がある週の上に出す
	const months = $derived(
		weeks.map((week) => {
			const first = week.find((d) => d?.date.endsWith('-01'));
			return first ? MONTHS[Number(first.date.slice(5, 7)) - 1] : '';
		})
	);

	let selected = $state<ActivityDay | null>(null);

	const passages = (n: number) =>
		`${n.toLocaleString('en-US')} ${n === 1 ? 'passage' : 'passages'}`;
	const formatDay = (date: string, weekday = true) =>
		new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
			timeZone: 'UTC',
			weekday: weekday ? 'short' : undefined,
			month: 'short',
			day: 'numeric'
		});

	// スマホでは横にスクロールする。開いたときは最新 (右端) を見せる
	function scrollToEnd(el: HTMLElement) {
		el.scrollLeft = el.scrollWidth;
	}
</script>

<section class="card">
	<h2>{passages(yearCount)} in the last year</h2>
	<div class="cal">
		<div class="days" aria-hidden="true">
			<span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span
			></span>
		</div>
		<div class="scroll" {@attach scrollToEnd}>
			<div class="months" aria-hidden="true">
				{#each months as month, i (i)}
					<span>{month}</span>
				{/each}
			</div>
			<div class="weeks">
				{#each weeks as week, wi (wi)}
					<div class="week">
						{#each week as day, di (di)}
							{#if day}
								<button
									type="button"
									class={['cell', `l${day.level}`, selected?.date === day.date && 'sel']}
									aria-label="{formatDay(day.date, false)}: {passages(day.count)}"
									aria-pressed={selected?.date === day.date}
									onclick={() => (selected = selected?.date === day.date ? null : day)}
								></button>
							{:else}
								<span class="cell none"></span>
							{/if}
						{/each}
					</div>
				{/each}
			</div>
		</div>
	</div>
	<div class="foot">
		<p class="picked" aria-live="polite">
			{#if selected}<b>{formatDay(selected.date)}</b> · {passages(selected.count)}{/if}
		</p>
		<div class="legend" aria-hidden="true">
			Less
			{#each [0, 1, 2, 3, 4] as level (level)}
				<span class="cell l{level}"></span>
			{/each}
			More
		</div>
	</div>
</section>

<style>
	.card {
		padding: 16px 18px;
		border: 1px solid var(--line);
		border-radius: 14px;
		background: var(--card);
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	h2 {
		margin: 0;
		font-size: 0.9375rem;
		font-weight: 600;
	}
	.cal {
		display: flex;
		gap: 6px;
	}
	.days {
		flex: none;
		width: 26px;
		padding-top: 18px;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.days span {
		height: 11px;
		font-size: 10px;
		line-height: 11px;
		color: var(--muted);
	}
	.scroll {
		min-width: 0;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.months,
	.weeks {
		display: flex;
		gap: 3px;
		width: max-content;
	}
	.months {
		height: 14px;
		margin-bottom: 4px;
	}
	.months span {
		width: 11px;
		font-size: 10px;
		color: var(--muted);
		white-space: nowrap;
	}
	.week {
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.cell {
		display: block;
		width: 11px;
		height: 11px;
		padding: 0;
		border: none;
		border-radius: 2px;
		background: var(--heat-0);
	}
	button.cell {
		cursor: pointer;
	}
	.l1 {
		background: var(--heat-1);
	}
	.l2 {
		background: var(--heat-2);
	}
	.l3 {
		background: var(--heat-3);
	}
	.l4 {
		background: var(--heat-4);
	}
	.none {
		background: transparent;
	}
	.sel {
		outline: 2px solid var(--fg);
		outline-offset: 1px;
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
	}
	.picked {
		margin: 0;
		min-height: 1.4em;
		font-size: 0.875rem;
	}
	.legend {
		display: flex;
		align-items: center;
		gap: 4px;
		margin-left: auto;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.legend .cell {
		margin: 0 1px;
	}
</style>
