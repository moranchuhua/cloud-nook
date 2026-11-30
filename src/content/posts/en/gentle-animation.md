---
locale: en
title: Lighter animation, more feeling
description: Starting with a floating star, a few thoughts on the rhythm and restraint of web animation.
date: 2026-11-14
tags: [Creative coding, Animation notes, CSS]
---

## Before adding motion, ask why

This is an example technical note. A button that lifts slightly on hover says, “You can click here.” If everything on the page spins at once, that signal disappears.

Animation should first help people understand. Atmosphere can come next, without making reading or interaction harder.

## Start with two properties

Many lightweight effects need only `transform` and `opacity`. This example gives a button a slight upward response while preserving its original layout dimensions.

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

### Leave room for a pause

Once a section has entered, let it settle. It does not need to perform again every time someone scrolls past. Save looping motion for a few background elements that do not interfere with understanding.

## Cleanup is part of animation

After navigation, release old listeners, animation frames, and scroll triggers. Initialization should have a matching cleanup function.

```ts
const controller = new AbortController();
window.addEventListener('resize', resizeCanvas, {
  signal: controller.signal,
});

// Call when leaving the page.
controller.abort();
```

## Quiet is a complete experience too

When visitors prefer reduced motion, the content should remain readable and easy to navigate. Animation is a form of expression, never a barrier to information.
