import { getProgress } from '#lib/server/passages.ts';
import type { LayoutServerLoad } from './$types';

// 上のバーの進み具合は、どのタブでも出すのでここで読む
export const load: LayoutServerLoad = async () => ({ progress: await getProgress() });
