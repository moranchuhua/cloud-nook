export type Cleanup = () => void;

export interface PageContext {
  /** 异步模块完成加载后，用它判断所属页面是否已经销毁。 */
  signal: AbortSignal;
  animated: boolean;
  fine: MediaQueryList;
  cleanups: Cleanup[];
  /** 所有监听器共用 AbortController；切页时统一解除。 */
  on: (
    target: EventTarget,
    event: string,
    callback: EventListener,
    options?: AddEventListenerOptions,
  ) => void;
}

/** 只保留最新鼠标坐标，每帧最多更新一次，避免高频事件重复计算布局。 */
export function createPointerFrame(update: (point: { x: number; y: number }) => void) {
  let frame = 0;
  let point = { x: 0, y: 0 };

  const cancel = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const schedule: EventListener = (event) => {
    const pointer = event as PointerEvent;
    point = { x: pointer.clientX, y: pointer.clientY };
    if (frame) return;

    frame = requestAnimationFrame(() => {
      frame = 0;
      update(point);
    });
  };

  return { schedule, cancel };
}
