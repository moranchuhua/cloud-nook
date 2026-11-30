import type { PageContext } from './lifecycle';

export function initializeImagePreview({ on, cleanups }: PageContext) {
  const article = document.querySelector('#article-body');
  const dialog = document.querySelector<HTMLDialogElement>('#image-preview');
  const close = dialog?.querySelector('button');
  const preview = dialog?.querySelector('img');
  const status = dialog?.querySelector('p');
  if (!article || !dialog || !close || !preview || !status || !dialog.showModal) return;

  let pressedBackdrop = false;
  on(close, 'click', () => dialog.close());
  on(dialog, 'pointerdown', (event) => {
    pressedBackdrop = event.target === dialog;
  });
  on(dialog, 'click', (event) => {
    if (pressedBackdrop && event.target === dialog) dialog.close();
    pressedBackdrop = false;
  });
  on(preview, 'load', () => {
    if (dialog.open && preview.complete && preview.naturalWidth) preview.hidden = false;
  });
  on(preview, 'error', () => {
    if (dialog.open && preview.complete && !preview.naturalWidth) status.hidden = false;
  });
  const reset = () => {
    preview.hidden = true;
    status.hidden = true;
    preview.removeAttribute('src');
    pressedBackdrop = false;
  };
  on(dialog, 'close', () => {
    if (!dialog.open) reset();
  });

  for (const image of article.querySelectorAll('img')) {
    const thumbnail = image.closest('picture') ?? image;
    if (thumbnail.closest('a, button')) continue;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'image-preview-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    const description = image.alt.trim();
    trigger.setAttribute('aria-label', description ? `放大图片：${description}` : '放大图片');
    thumbnail.replaceWith(trigger);
    trigger.append(thumbnail);

    on(trigger, 'click', () => {
      if (dialog.open) return;
      const source = image.currentSrc || image.getAttribute('src');
      if (!source) return;

      reset();
      preview.alt = image.alt;
      // 原生弹窗关闭时会恢复焦点。先聚焦触发按钮以兼容触屏和 Safari。
      trigger.focus({ preventScroll: true });
      dialog.showModal();
      preview.src = source;
    });
    cleanups.push(() => trigger.replaceWith(thumbnail));
  }

  cleanups.push(() => {
    if (dialog.open) dialog.close();
    reset();
  });
}
