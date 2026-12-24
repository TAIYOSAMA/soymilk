<script lang="ts">
	import { onMount } from 'svelte';
	import { refreshAll } from '$app/navigation';
	import { post } from '#lib/api.ts';
	import {
		DEFAULT_DISPLAY,
		TEXT_SIZES,
		THEMES,
		loadDisplay,
		saveDisplay,
		type Display
	} from '#lib/display.ts';
	import { DAY_START_HOURS, DEFAULT_SETTINGS, QUOTA_MAX, QUOTA_MIN } from '#lib/settings.ts';
	import type { Settings } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// ---- Reading (サーバーに保存。どの端末でも同じ)
	// 変えたら保存して読み直す (上のバーの「2/5」も変わる)。
	// ノルマのスライダーは、動かしている間は表示だけ変え、指を離したら保存する
	let quota = $derived(data.settings.dailyQuota);
	let dayStart = $derived(data.settings.dayStartHour);

	async function save(changes: Partial<Settings>) {
		try {
			await post('/api/settings', changes);
		} finally {
			await refreshAll();
		}
	}

	// ---- Appearance (この端末の localStorage に保存)
	// サーバーで描くときはわからないので、ブラウザで表示されてから読む
	let display = $state<Display>(DEFAULT_DISPLAY);
	onMount(() => {
		display = loadDisplay();
	});

	function setDisplay(change: Partial<Display>) {
		display = { ...display, ...change };
		saveDisplay(display);
	}

	const themeLabels = { auto: 'Auto', light: 'Light', dark: 'Dark' };

	// ---- 初期値に戻す (まとまりごと。押し間違えないように確認してから)
	const resets = {
		Reading: () => {
			quota = DEFAULT_SETTINGS.dailyQuota;
			dayStart = DEFAULT_SETTINGS.dayStartHour;
			save(DEFAULT_SETTINGS);
		},
		Appearance: () => setDisplay(DEFAULT_DISPLAY)
	};
	let confirming = $state<keyof typeof resets>('Reading');
	let dialog: HTMLDialogElement;

	function askReset(section: keyof typeof resets) {
		confirming = section;
		dialog.showModal();
	}
</script>

<svelte:head>
	<title>Settings · soymilk</title>
</svelte:head>

<div class="settings">
	<!-- 横向きの 2 列の画面だけ: 読む画面と同じ幅で、本文の見え方を確かめる見本 -->
	<div class="preview" aria-hidden="true">
		<article lang="en">
			<p class="topic">animal behavior</p>
			<p class="title">How Bees Share Directions</p>
			<!-- タグのあいだの空白も文の一部なので、整形しない -->
			<!-- prettier-ignore -->
			<p class="paragraph">Honeybees communicate the location of food through a movement known as the <span class="mark">waggle</span> dance. <span class="ev">The angle of the dance shows the direction of the flowers relative to the sun.</span></p>
			<!-- prettier-ignore -->
			<p class="paragraph">The length of each run tells the other bees how far they will have to fly, so a colony can <span class="mark">exploit</span> distant sources of nectar efficiently.</p>
		</article>
	</div>

	<div class="panel">
		<h1>Settings</h1>

		<section>
			<div class="head">
				<h2>Reading</h2>
				<button
					type="button"
					class="reset"
					disabled={quota === DEFAULT_SETTINGS.dailyQuota &&
						dayStart === DEFAULT_SETTINGS.dayStartHour}
					onclick={() => askReset('Reading')}
				>
					Reset
				</button>
			</div>
			<div class="group">
				<div class="row slider">
					<div class="line">
						<label for="quota">Daily goal</label>
						<output for="quota">{quota}</output>
					</div>
					<input
						id="quota"
						type="range"
						min={QUOTA_MIN}
						max={QUOTA_MAX}
						value={quota}
						oninput={(e) => (quota = e.currentTarget.valueAsNumber)}
						onchange={(e) => save({ dailyQuota: e.currentTarget.valueAsNumber })}
					/>
				</div>
				<div class="row">
					<label for="day-start">Day starts at</label>
					<select
						id="day-start"
						bind:value={
							() => dayStart,
							(h) => {
								dayStart = h;
								save({ dayStartHour: h });
							}
						}
					>
						{#each DAY_START_HOURS as h (h)}
							<option value={h}>{h}:00</option>
						{/each}
					</select>
				</div>
			</div>
		</section>

		<section>
			<div class="head">
				<h2>Appearance</h2>
				<button
					type="button"
					class="reset"
					disabled={display.size === DEFAULT_DISPLAY.size &&
						display.theme === DEFAULT_DISPLAY.theme}
					onclick={() => askReset('Appearance')}
				>
					Reset
				</button>
			</div>
			<div class="group">
				<div class="row">
					<span>Text size</span>
					<div class="seg" role="group" aria-label="Text size">
						{#each TEXT_SIZES as _, i (i)}
							<!-- 段階の違いがわかるように、この「A」だけは文字サイズの設定で大きさを変えない -->
							<button
								type="button"
								aria-label="Size {i + 1}"
								aria-pressed={display.size === i}
								style:font-size="{13 + 2 * i}px"
								onclick={() => setDisplay({ size: i })}
							>
								A
							</button>
						{/each}
					</div>
				</div>
				<div class="row">
					<span>Theme</span>
					<div class="seg" role="group" aria-label="Theme">
						{#each THEMES as theme (theme)}
							<button
								type="button"
								aria-pressed={display.theme === theme}
								onclick={() => setDisplay({ theme })}
							>
								{themeLabels[theme]}
							</button>
						{/each}
					</div>
				</div>
			</div>
			<!-- 縦長の画面だけ: 見本の文。上に置くと、文字を大きくしたときにボタンが指の下からずれるので下に置く -->
			<!-- prettier-ignore -->
			<p class="sample" lang="en" aria-hidden="true">Honeybees share the location of food through a <span class="mark">waggle</span> dance. <span class="ev">Its angle shows the direction of the flowers.</span></p>
		</section>
	</div>
</div>

<dialog
	bind:this={dialog}
	aria-labelledby="reset-title"
	onclose={() => {
		if (dialog.returnValue === 'reset') resets[confirming]();
	}}
>
	<form method="dialog">
		<p id="reset-title">Reset {confirming} to defaults?</p>
		<div class="actions">
			<button value="cancel">Cancel</button>
			<button value="reset" class="confirm">Reset</button>
		</div>
	</form>
</dialog>

<style>
	.panel {
		max-width: 42rem;
		margin: 0 auto;
		padding: 28px 16px 32px;
		display: flex;
		flex-direction: column;
		gap: 28px;
	}
	h1 {
		margin: 0;
		font-size: 2.125rem;
		line-height: 1.15;
		letter-spacing: -0.011em;
	}
	section {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: -12px 0 -12px 4px;
	}
	h2 {
		margin: 0;
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}
	.reset {
		min-height: 44px;
		padding: 0 4px;
		border: none;
		background: transparent;
		color: var(--on);
		font-size: 0.875rem;
		cursor: pointer;
	}
	.reset:disabled {
		color: var(--muted);
		opacity: 0.5;
		cursor: default;
	}
	dialog {
		box-sizing: border-box;
		width: min(22rem, calc(100vw - 48px));
		padding: 20px;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		background: var(--pop);
		color: var(--fg);
	}
	dialog::backdrop {
		background: rgba(0, 0, 0, 0.4);
	}
	dialog p {
		margin: 0 0 20px;
		font-size: 1rem;
		font-weight: 600;
	}
	.actions {
		display: flex;
		gap: 10px;
	}
	.actions button {
		flex: 1;
		min-height: 44px;
		border: 1px solid var(--line);
		border-radius: var(--r-pill);
		background: transparent;
		cursor: pointer;
		transition: scale 0.15s;
	}
	.actions button:active {
		scale: 0.95;
	}
	.actions .confirm {
		border-color: var(--accent);
		background: var(--accent);
		color: #fff;
		font-weight: 600;
	}
	.group {
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		background: var(--card);
	}
	.row {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px 16px;
		min-height: 60px;
		padding: 8px 18px;
		box-sizing: border-box;
		font-size: 1rem;
	}
	.row + .row {
		border-top: 1px solid var(--line);
	}
	.slider {
		flex-direction: column;
		align-items: stretch;
		gap: 6px;
		padding-top: 12px;
		padding-bottom: 12px;
	}
	.line {
		display: flex;
		justify-content: space-between;
	}
	output {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	select {
		min-height: 44px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: var(--r-sm);
		background: var(--bg);
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	input[type='range'] {
		width: 100%;
		min-height: 32px;
		margin: 0;
		accent-color: var(--accent);
		cursor: pointer;
	}
	.seg {
		display: flex;
		border: 1px solid var(--line);
		border-radius: var(--r-sm);
		overflow: hidden;
	}
	.seg button {
		min-width: 44px;
		min-height: 44px;
		padding: 0 12px;
		border: none;
		background: transparent;
		font-size: 0.9375rem;
		cursor: pointer;
	}
	.seg button + button {
		border-left: 1px solid var(--line);
	}
	.seg button[aria-pressed='true'] {
		background: var(--on-bg);
		color: var(--on);
		font-weight: 600;
	}

	/* 見本の英文 (PassageText と同じ見た目にする) */
	.mark {
		color: var(--mark);
	}
	.ev {
		background: var(--ev);
		padding: 0.15em 0;
		box-decoration-break: clone;
		-webkit-box-decoration-break: clone;
	}
	.sample {
		margin: 8px 0 0;
		padding: 14px 18px;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		font-size: 1.25rem;
		line-height: 1.85;
	}
	.preview {
		display: none;
	}
	.topic {
		margin: 0 0 6px;
		font-size: 0.8125rem;
		color: var(--muted);
	}
	.title {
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

	/* 横向きで幅が広いとき: 左に見本の英文、右に設定 (読む画面の本文と問題と同じ幅) */
	@media (orientation: landscape) and (min-width: 900px) {
		.settings {
			flex: 1;
			min-height: 0;
			display: grid;
			grid-template-columns: minmax(0, 1fr) 500px;
		}
		.preview {
			display: block;
			overflow-y: auto;
			padding: 30px 48px;
		}
		.preview article {
			max-width: 42rem;
			margin: 0 auto;
		}
		.panel {
			margin: 0;
			max-width: none;
			padding: 28px 32px;
			overflow-y: auto;
			border-left: 1px solid var(--line);
		}
		.sample {
			display: none;
		}
	}
</style>
