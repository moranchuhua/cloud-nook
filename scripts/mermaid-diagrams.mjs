// @ts-check
/// <reference types="node" />
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { defineHastPlugin, htmlToHast } from 'satteri';

const script = fileURLToPath(import.meta.resolve('mermaid/dist/mermaid.min.js'));

/**
 * @param {Readonly<import('satteri').HastNode>} node
 * @returns {Generator<{ node: Readonly<import('satteri').HastNode>, source: string }>}
 */
function* findDiagrams(node) {
  if (node.type === 'element' && node.tagName === 'pre') {
    const code = node.children[0];
    if (
      code?.type === 'element' &&
      code.tagName === 'code' &&
      Array.isArray(code.properties.className) &&
      code.properties.className.includes('language-mermaid')
    ) {
      const source = code.children
        .map((child) => (child.type === 'text' ? child.value : ''))
        .join('');
      if (source.trim()) yield { node, source };
    }
    return;
  }
  if ('children' in node) {
    for (const child of node.children) yield* findDiagrams(child);
  }
}

async function openBrowser() {
  const executablePath = process.env.MERMAID_CHROMIUM_PATH;
  try {
    return await puppeteer.launch({
      ...(executablePath ? { executablePath } : { channel: 'chrome' }),
      pipe: true,
      args: process.env.MERMAID_CHROMIUM_NO_SANDBOX === '1' ? ['--no-sandbox'] : [],
    });
  } catch (cause) {
    throw new Error('无法启动 Mermaid 构建浏览器。请安装 Chrome 或设置 MERMAID_CHROMIUM_PATH。', {
      cause,
    });
  }
}

export const mermaidDiagrams = defineHastPlugin({
  name: 'mermaid-diagrams',
  async after(root, context) {
    const diagrams = [...findDiagrams(root)];
    if (!diagrams.length) return;

    const prefix = createHash('sha256')
      .update(context.fileURL?.href ?? context.source)
      .digest('hex')
      .slice(0, 12);
    const browser = await openBrowser();
    try {
      const page = await browser.newPage();
      // 图表构建在独立页面中完成。阻止图表引用外部资源。
      await page.setContent(
        '<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:">',
      );
      await page.addScriptTag({ path: script });

      const svgs = await page.evaluate(
        async (diagrams) => {
          /** @type {unknown} */
          const runtime = Reflect.get(globalThis, 'mermaid');
          if (
            !runtime ||
            typeof runtime !== 'object' ||
            !('initialize' in runtime) ||
            typeof runtime.initialize !== 'function' ||
            !('render' in runtime) ||
            typeof runtime.render !== 'function'
          ) {
            throw new Error('无法加载 Mermaid 构建渲染器。');
          }

          runtime.initialize({
            startOnLoad: false,
            securityLevel: 'strict',
            suppressErrorRendering: true,
            theme: 'neutral',
            flowchart: { useMaxWidth: false },
          });

          /** @type {(string | null)[]} */
          const results = [];
          for (const { id, source } of diagrams) {
            try {
              /** @type {unknown} */
              const output = await runtime.render(id, source);
              results.push(
                output &&
                  typeof output === 'object' &&
                  'svg' in output &&
                  typeof output.svg === 'string'
                  ? output.svg
                  : null,
              );
            } catch {
              results.push(null);
            }
          }
          return results;
        },
        diagrams.map(({ source }, index) => ({ source, id: `mermaid-${prefix}-${index}` })),
      );

      for (const [index, { node }] of diagrams.entries()) {
        const svg = svgs[index];
        if (!svg) {
          context.report({
            node,
            severity: 'warning',
            message: 'Mermaid 图表无法渲染，已保留源码。',
          });
          continue;
        }
        // SVG 随正文渲染。加密文章的图表也会进入原有加密流程。
        const fragment = htmlToHast(
          `<div class="mermaid-diagram" tabindex="0" role="region" aria-label="Mermaid 图表">${svg}</div>`,
          { fragment: true },
        );
        if (fragment.type === 'root') context.replaceNode(node, fragment.children);
      }
    } finally {
      await browser.close();
    }
  },
});
