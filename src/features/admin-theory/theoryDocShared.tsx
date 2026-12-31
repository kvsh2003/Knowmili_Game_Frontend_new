import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';

export interface LegacyTheoryBlock {
  id?: string;
  type?: string;
  heading?: string;
  title?: string;
  label?: string;
  text?: string;
  content?: string;
  headers?: string[];
  rows?: string[][];
}

export interface TheoryDocumentRecord {
  id: string;
  code: string;
  title: string;
  summary?: string;
  category: string;
  countryCode?: string;
  categoryId?: string;
  categoryTitle?: string;
  subCategoryId?: string;
  subCategoryTitle?: string;
  levelNumber?: number;
  levelTitle?: string;
  documentHtml?: string;
  blocks?: LegacyTheoryBlock[];
  displayOrder?: number;
  status?: string;
  version?: number;
  source?: 'theory_doc' | 'exam_question';
  updatedAt?: string;
}

const FORBIDDEN_TAGS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'applet',
  'link',
  'meta',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'foreignobject',
]);

const ALLOWED_TAGS = new Set([
  // HTML document & worksheet structure tags
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'div',
  'span',
  'section',
  'article',
  'header',
  'footer',
  'aside',
  'main',
  'figure',
  'figcaption',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'strike',
  'del',
  'ins',
  'mark',
  'small',
  'sub',
  'sup',
  'ruby',
  'rt',
  'rp',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'blockquote',
  'hr',
  'br',
  'wbr',
  'table',
  'caption',
  'colgroup',
  'col',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'code',
  'pre',
  'kbd',
  'font',
  'img',
  'details',
  'summary',
  // Inline SVG tags for Kanji Writing Grids & Stroke Order diagrams
  'svg',
  'g',
  'defs',
  'symbol',
  'use',
  'path',
  'rect',
  'line',
  'circle',
  'ellipse',
  'polygon',
  'polyline',
  'text',
  'tspan',
  'textpath',
  'marker',
  'clippath',
  'mask',
  'pattern',
  'lineargradient',
  'radialgradient',
  'stop',
  'title',
  'desc',
  'metadata',
  'filter',
  'fegaussianblur',
  'feoffset',
  'feblend',
  'fecolormatrix',
  'femerge',
  'femergenode',
  'fedropshadow',
]);

const ALLOWED_ATTRS = new Set([
  // HTML attributes
  'id',
  'class',
  'title',
  'lang',
  'dir',
  'role',
  'style',
  'color',
  'face',
  'size',
  'colspan',
  'rowspan',
  'span',
  'align',
  'valign',
  'border',
  'cellpadding',
  'cellspacing',
  'alt',
  'src',
  'open',
  // SVG geometry, viewport, stroke, fill, text, marker, gradient & filter attributes (lowercased)
  'xmlns',
  'xmlns:xlink',
  'xml:space',
  'version',
  'viewbox',
  'preserveaspectratio',
  'focusable',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'dx',
  'dy',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'fx',
  'fy',
  'width',
  'height',
  'd',
  'points',
  'pathlength',
  'rotate',
  'transform',
  'transform-origin',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-miterlimit',
  'stroke-opacity',
  'opacity',
  'vector-effect',
  'paint-order',
  'shape-rendering',
  'text-rendering',
  'image-rendering',
  'display',
  'visibility',
  'overflow',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'letter-spacing',
  'word-spacing',
  'text-anchor',
  'dominant-baseline',
  'alignment-baseline',
  'baseline-shift',
  'text-decoration',
  'textlength',
  'lengthadjust',
  'writing-mode',
  'glyph-orientation-vertical',
  'marker-start',
  'marker-mid',
  'marker-end',
  'markerwidth',
  'markerheight',
  'markerunits',
  'refx',
  'refy',
  'orient',
  'clip-path',
  'clip-rule',
  'clippathunits',
  'mask',
  'maskunits',
  'maskcontentunits',
  'filter',
  'filterunits',
  'gradientunits',
  'gradienttransform',
  'spreadmethod',
  'offset',
  'stop-color',
  'stop-opacity',
  'patternunits',
  'patterncontentunits',
  'patterntransform',
  'stddeviation',
  'in',
  'in2',
  'result',
  'mode',
  'type',
  'values',
  'flood-color',
  'flood-opacity',
  'href',
  'xlink:href',
]);

const URL_REF_SVG_ATTRS = new Set([
  'fill',
  'stroke',
  'marker-start',
  'marker-mid',
  'marker-end',
  'clip-path',
  'mask',
  'filter',
]);

const ALLOWED_STYLE_PROPS = new Set([
  // Typography & colors
  'color',
  'background-color',
  'background',
  'font',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-decoration',
  'text-decoration-line',
  'text-decoration-color',
  'text-decoration-style',
  'text-decoration-thickness',
  'text-underline-offset',
  'text-align',
  'text-transform',
  'text-indent',
  'white-space',
  'word-break',
  'overflow-wrap',
  'vertical-align',
  'writing-mode',
  'text-orientation',
  'direction',
  // Flexbox & CSS Grid layout (required for multi-box Kanji Writing Grids)
  'display',
  'flex',
  'flex-direction',
  'flex-wrap',
  'flex-flow',
  'flex-grow',
  'flex-shrink',
  'flex-basis',
  'grid',
  'grid-template',
  'grid-template-columns',
  'grid-template-rows',
  'grid-template-areas',
  'grid-auto-columns',
  'grid-auto-rows',
  'grid-auto-flow',
  'grid-column',
  'grid-column-start',
  'grid-column-end',
  'grid-row',
  'grid-row-start',
  'grid-row-end',
  'grid-area',
  'gap',
  'row-gap',
  'column-gap',
  'align-items',
  'align-content',
  'align-self',
  'justify-items',
  'justify-content',
  'justify-self',
  'place-items',
  'place-content',
  'place-self',
  'order',
  // Local positioning & sizing
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'inset',
  'float',
  'clear',
  'box-sizing',
  'width',
  'min-width',
  'max-width',
  'height',
  'min-height',
  'max-height',
  'aspect-ratio',
  'margin',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'margin-inline',
  'margin-block',
  'padding',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'padding-inline',
  'padding-block',
  'overflow',
  'overflow-x',
  'overflow-y',
  'opacity',
  'box-shadow',
  // Borders, tables, lists & print breaks
  'border',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-width',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-style',
  'border-top-style',
  'border-right-style',
  'border-bottom-style',
  'border-left-style',
  'border-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'border-radius',
  'border-top-left-radius',
  'border-top-right-radius',
  'border-bottom-left-radius',
  'border-bottom-right-radius',
  'border-collapse',
  'border-spacing',
  'table-layout',
  'caption-side',
  'empty-cells',
  'outline',
  'outline-color',
  'outline-style',
  'outline-width',
  'outline-offset',
  'list-style',
  'list-style-type',
  'list-style-position',
  'break-inside',
  'page-break-inside',
  'break-after',
  'page-break-after',
  'break-before',
  'page-break-before',
  // SVG inline style properties
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-miterlimit',
  'stroke-opacity',
  'marker-start',
  'marker-mid',
  'marker-end',
  'dominant-baseline',
  'alignment-baseline',
  'text-anchor',
  'vector-effect',
  'paint-order',
  'shape-rendering',
  'transform',
  'transform-origin',
  'stop-color',
  'stop-opacity',
]);

function hasOnlySafeFragmentUrls(val: string): boolean {
  const matches = val.match(/url\s*\([^)]*\)/gi);
  if (!matches) return true;
  return matches.every((m) => /^url\(\s*['"]?#[-a-zA-Z0-9_:.]+['"]?\s*\)$/i.test(m));
}

function cleanInlineStyle(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!val) continue;
    if (!prop.startsWith('--') && !ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (/javascript:|expression\s*\(|-moz-binding|behavior\s*:/i.test(val)) continue;
    if (!hasOnlySafeFragmentUrls(val)) continue;
    if (prop === 'position' && !/^(static|relative|absolute)$/i.test(val)) continue;
    safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join('; ');
}

function scopeSingleCssSelector(selector: string): string {
  const trimmed = selector.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('.theory-docs-scope')) return trimmed;
  if (/^(?:html|body|:root)$/i.test(trimmed)) {
    return '.theory-docs-scope';
  }
  const replaced = trimmed.replace(/^(?:html|body|:root)(?=[\s>+~.#[:])/i, '.theory-docs-scope');
  if (replaced.startsWith('.theory-docs-scope')) return replaced;
  return `.theory-docs-scope ${replaced}`;
}

function splitTopLevelSelectors(selectorList: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selectorList.length; i += 1) {
    const ch = selectorList[i];
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      parts.push(selectorList.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(selectorList.slice(start));
  return parts;
}

export function sanitizeAndScopeTheoryCss(rawCss: string): string {
  const stripped = rawCss
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@(?:import|charset|namespace)\b[^;{}]*;?/gi, '')
    .replace(/<\/?style[^>]*>/gi, '')
    .trim();
  if (!stripped) return '';

  const processRules = (cssChunk: string): string => {
    const out: string[] = [];
    let cursor = 0;
    while (cursor < cssChunk.length) {
      const openIdx = cssChunk.indexOf('{', cursor);
      if (openIdx < 0) break;
      const header = cssChunk.slice(cursor, openIdx).trim();
      let depth = 1;
      let i = openIdx + 1;
      while (i < cssChunk.length && depth > 0) {
        if (cssChunk[i] === '{') depth += 1;
        else if (cssChunk[i] === '}') depth -= 1;
        i += 1;
      }
      const body = cssChunk.slice(openIdx + 1, i - 1).trim();
      cursor = i;

      if (!header || !body) continue;

      if (/^@(?:media|supports)\b/i.test(header)) {
        const inner = processRules(body);
        if (inner) out.push(`${header} { ${inner} }`);
        continue;
      }

      if (/^@(?:-[a-z]+-)?keyframes\b/i.test(header)) {
        if (!/javascript:|expression\s*\(|url\s*\(/i.test(body)) {
          out.push(`${header} { ${body} }`);
        }
        continue;
      }

      if (header.startsWith('@')) {
        continue;
      }

      const scopedSelectors = splitTopLevelSelectors(header)
        .map(scopeSingleCssSelector)
        .filter(Boolean);
      if (scopedSelectors.length === 0) continue;

      const cleanedBody = cleanInlineStyle(body);
      if (!cleanedBody) continue;
      out.push(`${scopedSelectors.join(', ')} { ${cleanedBody}; }`);
    }
    return out.join('\n');
  };

  return processRules(stripped);
}

export function sanitizeTheoryHtml(rawHtml?: string): string {
  const html = (rawHtml ?? '').trim();
  if (!html) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // Collect & safely scope any <style> blocks (including ones placed in <head> by HTML5 parser)
  const scopedCssBlocks: string[] = [];
  for (const styleEl of Array.from(doc.querySelectorAll('style'))) {
    const cssText = styleEl.textContent ?? '';
    const scoped = sanitizeAndScopeTheoryCss(cssText);
    if (scoped) scopedCssBlocks.push(scoped);
    styleEl.remove();
  }

  const sanitizeNode = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tagLower = el.tagName.toLowerCase();
        if (FORBIDDEN_TAGS.has(tagLower) || tagLower === 'style') {
          el.remove();
          continue;
        }
        if (!ALLOWED_TAGS.has(tagLower)) {
          // Unwrap unknown element while keeping its text/children
          sanitizeNode(el);
          const frag = doc.createDocumentFragment();
          while (el.firstChild) {
            frag.appendChild(el.firstChild);
          }
          el.replaceWith(frag);
          continue;
        }

        // Auto-add viewBox on fixed-pixel <svg width="W" height="H"> lacking viewBox so grids scale cleanly without clipping
        if (tagLower === 'svg' && !el.hasAttribute('viewBox')) {
          const lowerVb = el.getAttribute('viewbox');
          if (lowerVb) {
            el.removeAttribute('viewbox');
            el.setAttribute('viewBox', lowerVb);
          } else {
            const wRaw = (el.getAttribute('width') ?? '').trim();
            const hRaw = (el.getAttribute('height') ?? '').trim();
            if (/^\d+(?:\.\d+)?(?:px)?$/i.test(wRaw) && /^\d+(?:\.\d+)?(?:px)?$/i.test(hRaw)) {
              const w = Number.parseFloat(wRaw);
              const h = Number.parseFloat(hRaw);
              if (w > 0 && h > 0) {
                el.setAttribute('viewBox', `0 0 ${w} ${h}`);
              }
            }
          }
        }

        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim();

          if (name.startsWith('on')) {
            el.removeAttribute(attr.name);
            continue;
          }

          const isDataOrAria = name.startsWith('data-') || name.startsWith('aria-');
          if (!isDataOrAria && !ALLOWED_ATTRS.has(name)) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (name === 'href' || name === 'xlink:href') {
            if (!/^#[-a-zA-Z0-9_:.]+$/.test(val)) {
              el.removeAttribute(attr.name);
            }
            continue;
          }

          if (name === 'src') {
            if (
              tagLower !== 'img' ||
              !/^(?:https?:\/\/|\/|data:image\/(?:png|jpe?g|gif|webp);base64,)/i.test(val)
            ) {
              el.removeAttribute(attr.name);
            }
            continue;
          }

          if (URL_REF_SVG_ATTRS.has(name) && !hasOnlySafeFragmentUrls(val)) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (/javascript:/i.test(val)) {
            el.removeAttribute(attr.name);
            continue;
          }

          if (name === 'style') {
            const cleaned = cleanInlineStyle(attr.value);
            if (cleaned) {
              el.setAttribute('style', cleaned);
            } else {
              el.removeAttribute('style');
            }
          }
        }
        sanitizeNode(el);
      }
    }
  };

  sanitizeNode(doc.body);
  const stylePrefix =
    scopedCssBlocks.length > 0
      ? `<style data-theory-scoped-style="true">${scopedCssBlocks.join('\n')}</style>`
      : '';
  return `${stylePrefix}${doc.body.innerHTML}`;
}

export function TheoryRichContentRenderer({
  documentHtml,
  blocks = [],
  summary,
}: {
  documentHtml?: string;
  blocks?: LegacyTheoryBlock[];
  summary?: string;
}) {
  const safeHtml = sanitizeTheoryHtml(documentHtml).replace(
    /<hr[^>]*data-theory-page-break[^>]*>/gi,
    '',
  );

  if (safeHtml) {
    return (
      <div
        className="theory-docs-content theory-docs-scope max-w-none text-sm leading-relaxed text-[#11183C] [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_hr]:my-4 [&_hr]:border-slate-200 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2.5 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2.5 [&_th]:font-extrabold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  if (blocks.length > 0) {
    return (
      <div className="space-y-4">
        {blocks.map((block, idx) => {
          if (block.type === 'table' && Array.isArray(block.headers)) {
            return (
              <div key={block.id ?? idx} className="space-y-2">
                {block.title && (
                  <h3 className="text-sm font-extrabold text-[#11183C]">{block.title}</h3>
                )}
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#ADFF2F] text-[#11183C]">
                      <tr>
                        {block.headers.map((h, i) => (
                          <th key={i} className="px-3.5 py-2.5 font-extrabold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(block.rows ?? []).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3.5 py-2.5 text-slate-700">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          if (
            block.type === 'callout' ||
            block.type === 'Information note' ||
            block.type === 'Warning' ||
            block.type === 'Grammar pattern'
          ) {
            return (
              <div
                key={block.id ?? idx}
                className="space-y-1 rounded-2xl border border-slate-200 bg-[#F6FDE8] p-4"
              >
                <p className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
                  <Sparkles className="h-3.5 w-3.5" />
                  {block.label || block.type || 'Note'}
                </p>
                <p className="whitespace-pre-line text-sm font-semibold text-[#11183C]">
                  {block.text || block.content || ''}
                </p>
              </div>
            );
          }

          if (block.type === 'Heading') {
            return (
              <h2 key={block.id ?? idx} className="pt-2 text-xl font-extrabold text-[#11183C]">
                {block.content || block.text || ''}
              </h2>
            );
          }

          return (
            <div key={block.id ?? idx} className="space-y-1.5">
              {(block.heading || block.title) && (
                <h3 className="text-base font-extrabold text-[#11183C]">
                  {block.heading || block.title}
                </h3>
              )}
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {block.text || block.content || ''}
              </p>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <p className="text-sm leading-relaxed text-slate-600">
      {summary || 'No theory content added yet.'}
    </p>
  );
}

const THEORY_SYNC_CHANNEL = 'knowmili-theory-docs-sync';
const THEORY_SYNC_STORAGE_KEY = 'knowmili_theory_docs_updated_at';
const THEORY_CUSTOM_EVENT = 'knowmili:theory-docs-updated';

export function broadcastTheoryUpdate(): void {
  const payload = { updatedAt: Date.now() };
  try {
    localStorage.setItem(THEORY_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(THEORY_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEORY_CUSTOM_EVENT, { detail: payload }));
  }
}

export function subscribeTheoryUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(THEORY_SYNC_CHANNEL);
      ch.onmessage = () => onUpdate();
    }
  } catch {
    ch = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === THEORY_SYNC_STORAGE_KEY) onUpdate();
  };
  const onCustom = () => onUpdate();

  window.addEventListener('storage', onStorage);
  window.addEventListener(THEORY_CUSTOM_EVENT, onCustom);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(THEORY_CUSTOM_EVENT, onCustom);
  };
}
