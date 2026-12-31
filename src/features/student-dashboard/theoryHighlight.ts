import {
  THEORY_HIGHLIGHT_COLORS,
  type TheoryReaderHighlight,
} from '@/features/student-dashboard/theoryReaderShared';

export interface TheoryTextSelection {
  quote: string;
  prefix: string;
  suffix: string;
  rect: DOMRect;
}

function textNodes(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.parentElement?.closest('svg, style, script')) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: Text[] = [];
  let current = walker.nextNode();
  while (current) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }
  return nodes;
}

export function theoryRootText(root: HTMLElement) {
  return textNodes(root)
    .map((node) => node.nodeValue ?? '')
    .join('');
}

export function clearTheoryMarks(root: HTMLElement) {
  root.querySelectorAll('mark[data-theory-note-id], mark[data-theory-search]').forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
  });
}

function findQuoteOffset(haystack: string, quote: string, prefix: string, suffix: string) {
  if (!quote) return -1;
  let from = 0;
  while (from <= haystack.length) {
    const index = haystack.indexOf(quote, from);
    if (index < 0) return haystack.indexOf(quote);
    const before = haystack.slice(Math.max(0, index - prefix.length), index);
    const after = haystack.slice(index + quote.length, index + quote.length + suffix.length);
    const prefixOk = !prefix || before.endsWith(prefix) || prefix.endsWith(before);
    const suffixOk = !suffix || after.startsWith(suffix) || suffix.startsWith(after);
    if (prefixOk && suffixOk) return index;
    from = index + 1;
  }
  return haystack.indexOf(quote);
}

function wrapTextRange(
  root: HTMLElement,
  start: number,
  end: number,
  apply: (mark: HTMLElement) => void,
) {
  const nodes = textNodes(root);
  let cursor = 0;
  const targets: Array<{ node: Text; localStart: number; localEnd: number }> = [];
  for (const node of nodes) {
    const value = node.nodeValue ?? '';
    const nodeStart = cursor;
    const nodeEnd = cursor + value.length;
    cursor = nodeEnd;
    if (nodeEnd <= start || nodeStart >= end) continue;
    const localStart = Math.max(0, start - nodeStart);
    const localEnd = Math.min(value.length, end - nodeStart);
    if (localStart < localEnd) targets.push({ node, localStart, localEnd });
  }
  for (let i = targets.length - 1; i >= 0; i -= 1) {
    const target = targets[i];
    if (!target) continue;
    const range = document.createRange();
    range.setStart(target.node, target.localStart);
    range.setEnd(target.node, target.localEnd);
    const mark = document.createElement('mark');
    apply(mark);
    range.surroundContents(mark);
  }
}

export function applyTheoryHighlights(root: HTMLElement, highlights: TheoryReaderHighlight[]) {
  const haystack = theoryRootText(root);
  for (const highlight of highlights) {
    const start = findQuoteOffset(haystack, highlight.quote, highlight.prefix, highlight.suffix);
    if (start < 0) continue;
    const color =
      THEORY_HIGHLIGHT_COLORS.find((item) => item.id === highlight.color)?.background ?? '#FEF08A';
    wrapTextRange(root, start, start + highlight.quote.length, (mark) => {
      mark.dataset.theoryNoteId = highlight.id;
      mark.style.backgroundColor = color;
      mark.style.color = 'inherit';
      mark.style.borderRadius = '3px';
      mark.style.padding = '0 1px';
      mark.title = highlight.comment || 'Highlight';
    });
  }
}

export function applyTheorySearchMarks(root: HTMLElement, query: string) {
  const needle = query.trim();
  if (!needle) return 0;
  const haystack = theoryRootText(root);
  const lowerHaystack = haystack.toLowerCase();
  const lowerNeedle = needle.toLowerCase();
  const ranges: Array<{ start: number; end: number }> = [];
  let from = 0;
  while (from < lowerHaystack.length) {
    const index = lowerHaystack.indexOf(lowerNeedle, from);
    if (index < 0) break;
    ranges.push({ start: index, end: index + needle.length });
    from = index + Math.max(1, needle.length);
  }
  for (let i = ranges.length - 1; i >= 0; i -= 1) {
    const range = ranges[i];
    if (!range) continue;
    wrapTextRange(root, range.start, range.end, (mark) => {
      mark.dataset.theorySearch = '1';
      mark.style.backgroundColor = '#FDBA74';
      mark.style.color = 'inherit';
      mark.style.borderRadius = '3px';
    });
  }
  return ranges.length;
}

export function readTheorySelection(root: HTMLElement): TheoryTextSelection | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const quote = selection.toString().replace(/\s+/g, ' ').trim();
  if (!quote) return null;
  const haystack = theoryRootText(root);
  const rawQuote = selection.toString();
  const start = haystack.indexOf(rawQuote);
  const prefix = start >= 0 ? haystack.slice(Math.max(0, start - 24), start) : '';
  const suffix =
    start >= 0 ? haystack.slice(start + rawQuote.length, start + rawQuote.length + 24) : '';
  return {
    quote: rawQuote,
    prefix,
    suffix,
    rect: range.getBoundingClientRect(),
  };
}

export function scrollToTheoryMark(root: HTMLElement, noteId: string) {
  const mark = root.querySelector(`mark[data-theory-note-id="${CSS.escape(noteId)}"]`);
  mark?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

export function collectTheoryHeadings(root: HTMLElement) {
  return Array.from(root.querySelectorAll('h1, h2, h3')).map((heading, index) => {
    const id = heading.id || `theory-heading-${index}`;
    heading.id = id;
    return {
      id,
      text: (heading.textContent ?? '').trim() || `Section ${index + 1}`,
      level: heading.tagName.toLowerCase(),
    };
  });
}
