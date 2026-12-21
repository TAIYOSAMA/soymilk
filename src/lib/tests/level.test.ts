import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelAfter, START_LEVEL } from '../level.ts';

test('成績がなければ初期レベル', () => {
	assert.equal(levelAfter([]), START_LEVEL);
});

test('直近3本の平均が4以上で1つ上がる', () => {
	assert.equal(levelAfter([4, 4, 4]), START_LEVEL + 1);
	assert.equal(levelAfter([5, 3, 4]), START_LEVEL + 1);
	assert.equal(levelAfter([5, 5]), START_LEVEL); // まだ2本
});

test('上がったら、新しいレベルで3本読むまで次は上がらない', () => {
	assert.equal(levelAfter([5, 5, 5, 5, 5]), START_LEVEL + 1);
	assert.equal(levelAfter([5, 5, 5, 5, 5, 5]), START_LEVEL + 2);
});

test('2問以下が2本続くと1つ下がる', () => {
	assert.equal(levelAfter([2, 1]), START_LEVEL - 1);
	assert.equal(levelAfter([2, 3, 2]), START_LEVEL); // 続いていない
});

test('1より下、10より上にはならない', () => {
	assert.equal(levelAfter(Array(20).fill(0)), 1);
	assert.equal(levelAfter(Array(60).fill(5)), 10);
});
