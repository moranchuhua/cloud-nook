import { defineMdastPlugin } from 'satteri';

export const markdownLineBreaks = defineMdastPlugin({
  name: 'preserve-markdown-line-breaks',
  text(node, context) {
    const lines = node.value.split(/\r\n|\r|\n/);
    if (lines.length < 2) return;

    /** @type {import('satteri').MdastContent[]} */
    const replacement = [];
    for (const [index, value] of lines.entries()) {
      if (index > 0) replacement.push({ type: 'break' });
      if (value) replacement.push({ type: 'text', value });
    }
    context.replaceNode(node, replacement);
  },
});
