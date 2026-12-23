import { getActivity } from '#lib/server/activity.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ activity: await getActivity() });
