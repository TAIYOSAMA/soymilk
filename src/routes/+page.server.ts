import { createPassageFor, findPassageByDate, todayJst } from '#lib/server/passages.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const date = todayJst();
	const passage = await findPassageByDate(date);
	if (passage) return { passage, generating: null };

	// まだ今日の分がない: 生成を始めて、終わるのを待たずにページを返す。
	// Promise をそのまま返すと、SvelteKit が出来上がった時点でブラウザに流してくれる。
	return { passage: null, generating: createPassageFor(date) };
};
