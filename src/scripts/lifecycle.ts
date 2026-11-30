export type Cleanup = () => void;

export interface PageContext {
  /** 异步模块完成加载后，用它判断所属页面是否已经销毁。 */
  signal: AbortSignal;
  cleanups: Cleanup[];
  /** 所有监听器共用 AbortController；切页时统一解除。 */
  on: (
    target: EventTarget,
    event: string,
    callback: EventListener,
    options?: AddEventListenerOptions,
  ) => void;
}

export interface EffectsContext extends PageContext {
  animated: boolean;
  fine: MediaQueryList;
}

export function createPageContext() {
  const controller = new AbortController();
  const cleanups: Cleanup[] = [];
  const page: PageContext = {
    signal: controller.signal,
    cleanups,
    on(target, event, callback, options = {}) {
      target.addEventListener(event, callback, { ...options, signal: controller.signal });
    },
  };
  return {
    page,
    dispose() {
      controller.abort();
      // 后初始化的资源先释放。
      [...cleanups].reverse().forEach((cleanup) => cleanup());
    },
  };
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
