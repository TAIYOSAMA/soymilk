import { generateNext, getCurrentPassage, getProgress } from '#lib/server/passages.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const progress = await getProgress();
	const passage = await getCurrentPassage();
	if (passage) return { progress, passage, generating: null };

	// 読む英文がない: 生成を始めて、終わるのを待たずにページを返す。
	// Promise をそのまま返すと、SvelteKit が出来上がった時点でブラウザに流してくれる。
	return { progress, passage: null, generating: generateNext() };
};
