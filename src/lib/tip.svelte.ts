import type { Attachment } from 'svelte/attachments';

/** 吹き出しの中身。main は太字、sub はそのあとに続け、note は 2 行目に小さく出す */
export type TipContent = { main: string; sub?: string; note?: string };

/**
 * グラフの吹き出し (GitHub の草と同じ)。マウスは乗せるだけで出て、離すと消える。
 * タッチは押すと出て、もう一度押すか外を押すと消える。キーボードはフォーカスで出る。
 * 吹き出しは frame (カードなど) の中に置き、frame からの位置で出す。
 */
export class Tip {
	key = $state<string | number | null>(null);
	content = $state<TipContent | null>(null);
	/** 吹き出しの矢印の先 (anchor の上端の真ん中)。frame からの位置 */
	x = $state(0);
	y = $state(0);
	width = $state(0);
	/** タッチで押して出したとき true (外を押すまで消さない) */
	pinned = $state(false);

	#frame: HTMLElement | null = null;
	#el: HTMLElement | null = null;

	#show(el: HTMLElement, anchor: HTMLElement, key: string | number, content: TipContent) {
		if (!this.#frame) return;
		const f = this.#frame.getBoundingClientRect();
		const a = anchor.getBoundingClientRect();
		this.#el = el;
		this.key = key;
		this.content = content;
		this.x = a.left + a.width / 2 - f.left;
		this.y = a.top - f.top;
		this.width = f.width;
	}

	hide = () => {
		this.#el = null;
		this.key = null;
		this.content = null;
		this.pinned = false;
	};

	/** 吹き出しを置く要素 (position: relative にしておく) */
	frame: Attachment<HTMLElement> = (frame) => {
		this.#frame = frame;
		const outside = (e: PointerEvent) => {
			if (this.pinned && !this.#el?.contains(e.target as Node)) this.hide();
		};
		// 横スクロールや画面の大きさが変わると位置がずれるので消す
		const onScroll = () => this.content && this.hide();
		document.addEventListener('pointerdown', outside);
		frame.addEventListener('scroll', onScroll, true);
		window.addEventListener('resize', this.hide);
		return () => {
			document.removeEventListener('pointerdown', outside);
			frame.removeEventListener('scroll', onScroll, true);
			window.removeEventListener('resize', this.hide);
			this.#frame = null;
		};
	};

	/** 吹き出しを出す項目。anchor を渡すと、その要素の上に出す (棒の先など) */
	item(
		key: string | number,
		content: () => TipContent,
		anchor?: (el: HTMLElement) => HTMLElement | null
	): Attachment<HTMLElement> {
		return (el) => {
			const show = () => this.#show(el, anchor?.(el) ?? el, key, content());
			let pointer = '';
			const enter = (e: PointerEvent) => {
				if (e.pointerType !== 'mouse') return;
				this.pinned = false;
				show();
			};
			const leave = (e: PointerEvent) => {
				if (e.pointerType === 'mouse' && !this.pinned && this.#el === el) this.hide();
			};
			const down = (e: PointerEvent) => (pointer = e.pointerType);
			const click = () => {
				if (pointer === 'touch' || pointer === 'pen') {
					if (this.pinned && this.#el === el) this.hide();
					else {
						show();
						this.pinned = true;
					}
				}
				pointer = '';
			};
			const focus = () => el.matches(':focus-visible') && show();
			const blur = () => this.#el === el && !this.pinned && this.hide();
			el.addEventListener('pointerenter', enter);
			el.addEventListener('pointerleave', leave);
			el.addEventListener('pointerdown', down);
			el.addEventListener('click', click);
			el.addEventListener('focus', focus);
			el.addEventListener('blur', blur);
			return () => {
				el.removeEventListener('pointerenter', enter);
				el.removeEventListener('pointerleave', leave);
				el.removeEventListener('pointerdown', down);
				el.removeEventListener('click', click);
				el.removeEventListener('focus', focus);
				el.removeEventListener('blur', blur);
				if (this.#el === el) this.hide();
			};
		};
	}
}
