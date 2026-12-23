/** アプリの設定の初期値と選べる範囲 (画面とサーバーの両方で使う) */

import type { Settings } from './types.ts';

export const DEFAULT_SETTINGS: Settings = { dailyQuota: 5, dayStartHour: 4 };

/** 1日のノルマ (本) */
export const QUOTA_MIN = 1;
export const QUOTA_MAX = 10;

/**
 * 1日の区切りの時刻。夜ふかしして読んだ分を前の日に数えるための設定なので、
 * 意味があるのは夜中から朝まで。選択肢を絞って迷わないようにする (ユーザー確認済み)
 */
export const DAY_START_HOURS = [0, 1, 2, 3, 4, 5, 6];
