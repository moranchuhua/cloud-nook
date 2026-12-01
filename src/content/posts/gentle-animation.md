---
title: 让动画轻一点，让感受多一点
description: 从一个漂浮的小星星开始，聊聊网页动画的节奏与分寸。
date: 2026-11-14
category: 前端
tags: [创意编程, 动画笔记, CSS]
---

## 动起来之前，先问为什么

这是本站的示例技术手记。一个按钮在鼠标经过时轻轻抬起，会告诉人「这里可以点击」。如果整个页面都同时旋转，这个信号反而会消失。

动画首先应该帮助理解。视觉气氛可以是第二层，但不能让阅读和操作付出额外代价。

## 用两个属性开始

很多轻量反馈只需要 `transform` 与 `opacity`。下面的例子为按钮提供一点向上的反馈，同时保持原始布局尺寸。

```css
.little-button {
  transition: transform 240ms ease;
}

.little-button:hover {
  transform: translateY(-3px);
}

@media (prefers-reduced-motion: reduce) {
  .little-button {
    transition: none;
  }
  .little-button:hover {
    transform: none;
  }
}
```

### 留出停顿

一次区块入场之后，可以让它安静下来。不需要每次滚过都重新表演。把循环动画留给少数不影响理解的背景元素，页面就有了主次。

## 把清理也当作动画的一部分

页面切换后，旧的监听器、动画帧与滚动触发器应该随之释放。初始化函数最好同时拥有一个清理函数，让创建和销毁成对出现。

```ts
const controller = new AbortController();
window.addEventListener('resize', resizeCanvas, {
  signal: controller.signal,
});

// 页面离开时调用
controller.abort();
```

## 安静也是完整的体验

当访客开启减少动态效果时，内容仍然应该可读、可导航。动画是一种表达方式，而不该成为通往信息的门槛。
