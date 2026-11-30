import assert from 'node:assert/strict';
import test from 'node:test';
import { activeHeadingIndex, readingProgress } from '../src/scripts/reading-position.ts';
import { validateLocalizedEntries } from '../src/utils/content-validation.ts';

test('短文全部可见即完成，尚未进入视口时为零', () => {
  assert.equal(readingProgress(400, 200, 900), 1);
  assert.equal(readingProgress(900, 200, 900), 0);
  assert.equal(readingProgress(800, 200, 900), 0.5);
  assert.equal(readingProgress(-100, 200, 900), 1);
});

test('长文在正文顶端开始、底端进入视口时完成，空正文不产生无效值', () => {
  assert.equal(readingProgress(300, 2000, 800), 0);
  assert.equal(readingProgress(-600, 2000, 800), 0.5);
  assert.equal(readingProgress(-1200, 2000, 800), 1);
  assert.equal(readingProgress(-2000, 2000, 800), 1);
  assert.equal(readingProgress(0, 0, 800), 0);
});

test('目录支持向下阅读、长章节、向上回滚和直接跳转', () => {
  assert.equal(activeHeadingIndex([200, 900, 2000], 100), -1);
  assert.equal(activeHeadingIndex([-800, -100, 1000], 100), 1);
  assert.equal(activeHeadingIndex([-1600, -900, 200], 100), 1);
  assert.equal(activeHeadingIndex([-100, 600, 1700], 100), 0);
  assert.equal(activeHeadingIndex([-1700, -1000, 100.5], 100), 2);
  assert.equal(activeHeadingIndex([], 100), -1);
});

test('正文末尾标题无需到达顶部阅读线；锚点容许 CSS 留白与子像素误差', () => {
  const tops = [-1198.8, -980, -418, -267, 129.9];
  const completed = readingProgress(-1198.8, 1419.3, 566) === 1;
  assert.equal(completed, true);
  assert.equal(activeHeadingIndex(tops, completed ? 566 : 100), 4);
  // 标题停在 130.2px，减去自身 30px 的 scroll-margin 后，应命中 100px 阅读线。
  assert.equal(activeHeadingIndex([130.2 - 30, 500], 100), 0);
});

test('中英文可以共享 slug，但目录与语言必须一致且路由不可重复', () => {
  const zh = { id: 'hello', data: { locale: 'zh-cn' } };
  const en = { id: 'en/hello', data: { locale: 'en' } };
  assert.doesNotThrow(() => validateLocalizedEntries('posts', [zh, en]));
  assert.throws(
    () => validateLocalizedEntries('posts', [{ ...en, data: { locale: 'zh-cn' } }]),
    /en\/hello.*locale.*en/,
  );
  assert.throws(
    () => validateLocalizedEntries('works', [{ ...zh, data: { locale: 'en' } }]),
    /works\/hello.*locale/,
  );
  assert.throws(() => validateLocalizedEntries('posts', [zh, zh]), /重复的内容路由/);
});
