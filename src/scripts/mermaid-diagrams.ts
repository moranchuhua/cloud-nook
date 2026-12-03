import type { PageContext } from './lifecycle';

// Mermaid 使用全局配置和临时 DOM，跨页面的渲染任务也按顺序执行。
let rendering = Promise.resolve();
let sequence = 0;

export function initializeMermaid({ signal, cleanups }: PageContext) {
  const codes = [...document.querySelectorAll<HTMLElement>('.prose pre > code.language-mermaid')];
  if (!codes.length) return;

  let target: HTMLDivElement | undefined;
  cleanups.push(() => target?.remove());

  rendering = rendering
    .then(async () => {
      if (signal.aborted) return;
      const { default: mermaid } = await import('mermaid');
      await document.fonts.ready;
      if (signal.aborted) return;

      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        suppressErrorRendering: true,
        htmlLabels: false,
        theme: 'neutral',
        flowchart: { useMaxWidth: false },
      });

      for (const code of codes) {
        if (signal.aborted) return;
        const pre = code.parentElement;
        const source = code.textContent ?? '';
        if (!pre?.isConnected || !source.trim()) continue;

        target = document.createElement('div');
        target.className = 'mermaid-render-target';
        target.setAttribute('aria-hidden', 'true');
        document.body.append(target);
        try {
          const { svg } = await mermaid.render(`mermaid-${++sequence}`, source, target);
          if (signal.aborted || !pre.isConnected) return;
          const diagram = document.createElement('div');
          diagram.className = 'mermaid-diagram';
          diagram.tabIndex = 0;
          diagram.setAttribute('role', 'region');
          diagram.setAttribute('aria-label', 'Mermaid 图表');
          diagram.innerHTML = svg;
          pre.replaceWith(diagram);
        } catch {
          // 无效图表保留原始代码块，继续渲染其他图表。
        } finally {
          target.remove();
          target = undefined;
        }
      }
    })
    .catch((error: unknown) => {
      if (!signal.aborted) console.error('Mermaid 加载失败：', error);
    });
}
