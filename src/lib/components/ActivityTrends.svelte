<script lang="ts">
	import ChartTip from './ChartTip.svelte';
	import { Tip } from '#lib/tip.svelte.ts';
	import type { ActivityPassage } from '#lib/types.ts';

	// 直近 30 本の読解の点数 (棒) とレベル (階段の線)。横軸をそろえて上下に並べる。
	// 30 本に満たないときは右 (新しい側) に寄せる。
	// 棒や線にマウスを乗せる (タッチなら押す) と吹き出しが出て、上下のグラフの同じ 1 本に印が付く
	let { recent }: { recent: ActivityPassage[] } = $props();

	const SLOTS = 30;
	const offset = $derived(SLOTS - recent.length);

	// レベルの線は viewBox (横 = 何本目、縦 = 0〜100) で描き、縦横に引き伸ばす
	const range = $derived.by(() => {
		const levels = recent.map((p) => p.level);
		const lo = Math.min(...levels) - 1;
		const hi = Math.max(...levels) + 2;
		return { min: Math.min(...levels), max: Math.max(...levels), lo, hi };
	});
	const y = (level: number) => 100 - ((level - range.lo) / (range.hi - range.lo)) * 100;
	const path = $derived(
		recent
			.map((p, i) => `${i ? 'L' : 'M'}${offset + i} ${y(p.level)} L${offset + i + 1} ${y(p.level)}`)
			.join(' ')
	);
	const last = $derived(recent.at(-1));

	const tip = new Tip();
	const active = $derived(typeof tip.key === 'number' ? tip.key : null);

	const formatDay = (date: string) =>
		new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
			timeZone: 'UTC',
			month: 'short',
			day: 'numeric'
		});
	const label = (p: ActivityPassage) =>
		`${formatDay(p.date)}, ${p.title}: ${p.score} of 5, level ${p.level}`;
	const mark = (el: HTMLElement) => el.querySelector<HTMLElement>('.mark');
</script>

<section class="card" {@attach tip.frame}>
	<div class="head">
		<h2>Score</h2>
		<span class="cap">Last {SLOTS} passages</span>
	</div>
	<div class="chart">
		<div class="axis" aria-hidden="true">
			<span style:top="0">5</span><span style:top="100%">0</span>
		</div>
		<div class="plot bars">
			{#each recent as p, i (i)}
				<button
					type="button"
					class={['slot', active !== null && active !== i && 'dim']}
					style:grid-column={offset + i + 1}
					aria-label={label(p)}
					{@attach tip.item(
						i,
						() => ({ main: `${p.score}/5`, sub: `on ${formatDay(p.date)}`, note: p.title }),
						mark
					)}
				>
					<span class="bar mark" style:height="max(2px, {(p.score / 5) * 100}%)"></span>
				</button>
			{/each}
		</div>
	</div>

	<h2 class="level-title">Level</h2>
	<div class="chart">
		{#if last}
			<div class="axis" aria-hidden="true">
				<span style:top="{y(range.max)}%">{range.max}</span>
				{#if range.min !== range.max}
					<span style:top="{y(range.min)}%">{range.min}</span>
				{/if}
			</div>
		{/if}
		<div class="plot line">
			<svg viewBox="0 0 {SLOTS} 100" preserveAspectRatio="none" aria-hidden="true">
				<path d={path} />
			</svg>
			{#if last && active === null}
				<span class="end" style:top="calc({y(last.level)}% - 22px)">Lv {last.level}</span>
			{/if}
			<div class="hits">
				{#each recent as p, i (i)}
					<button
						type="button"
						class="hit"
						style:grid-column={offset + i + 1}
						aria-label={label(p)}
						{@attach tip.item(
							i,
							() => ({ main: `Lv ${p.level}`, sub: `on ${formatDay(p.date)}`, note: p.title }),
							mark
						)}
					>
						<span class={['dot', 'mark', active === i && 'on']} style:top="{y(p.level)}%"></span>
					</button>
				{/each}
			</div>
		</div>
	</div>
	<ChartTip {tip} />
</section>

<style>
	.card {
		position: relative;
		padding: 20px;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		background: var(--card);
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
	}
	h2 {
		margin: 0;
		font-size: 1.0625rem;
		font-weight: 600;
	}
	.level-title {
		margin-top: 10px;
	}
	.cap {
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.chart {
		display: flex;
		gap: 8px;
	}
	.axis {
		position: relative;
		flex: none;
		width: 22px;
		font-size: 0.8125rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.axis span {
		position: absolute;
		right: 0;
		translate: 0 -50%;
	}
	.plot {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.bars {
		height: 84px;
		display: grid;
		grid-template-columns: repeat(30, minmax(0, 1fr));
		border-top: 1px solid var(--line);
		border-bottom: 1px solid var(--line);
	}
	.slot {
		grid-row: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 100%;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
	}
	.bar {
		width: min(24px, 55%);
		border-radius: 3px 3px 0 0;
		background: var(--chart);
	}
	.dim .bar {
		opacity: 0.55;
	}
	.line {
		height: 64px;
		border-bottom: 1px solid var(--line);
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	path {
		fill: none;
		stroke: var(--chart);
		stroke-width: 2px;
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.end {
		position: absolute;
		right: 0;
		font-size: 0.8125rem;
		font-weight: 600;
	}
	.hits {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: repeat(30, minmax(0, 1fr));
	}
	.hit {
		position: relative;
		grid-row: 1;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
	}
	.dot {
		position: absolute;
		left: 50%;
		width: 8px;
		height: 8px;
		translate: -50% -50%;
		border: 2px solid var(--card);
		border-radius: 50%;
		background: var(--chart);
		opacity: 0;
	}
	.dot.on {
		opacity: 1;
	}
</style>
