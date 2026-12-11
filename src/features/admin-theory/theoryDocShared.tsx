import { Sparkles } from 'lucide-react';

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
  categoryId?: string;
  categoryTitle?: string;
  subCategoryId?: string;
  subCategoryTitle?: string;
  documentHtml?: string;
  blocks?: LegacyTheoryBlock[];
  displayOrder?: number;
  status?: string;
  version?: number;
  source?: 'theory_doc' | 'exam_question';
  updatedAt?: string;
}

const ALLOWED_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'P',
  'DIV',
  'SPAN',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'STRIKE',
  'SUB',
  'SUP',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'HR',
  'BR',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
  'CODE',
  'PRE',
  'FONT',
]);

const ALLOWED_ATTRS = new Set([
  'style',
  'color',
  'face',
  'size',
  'colspan',
  'rowspan',
  'align',
  'data-theory-row',
]);

const ALLOWED_STYLE_PROPS = new Set([
  'color',
  'background-color',
  'background',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
  'border',
  'border-top',
  'border-bottom',
  'border-left',
  'border-right',
  'border-color',
  'border-width',
  'border-style',
  'border-collapse',
  'border-radius',
  'padding',
  'padding-top',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'margin',
  'margin-top',
  'margin-bottom',
  'width',
  'min-width',
  'max-width',
  'line-height',
  'vertical-align',
  'list-style-type',
]);

function cleanInlineStyle(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (/url\s*\(|javascript:|expression\s*\(/i.test(val)) continue;
    safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join('; ');
}

export function sanitizeTheoryHtml(rawHtml?: string): string {
  const html = (rawHtml ?? '').trim();
  if (!html) return '';
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const sanitizeNode = (node: Node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (
          el.tagName === 'SCRIPT' ||
          el.tagName === 'IFRAME' ||
          el.tagName === 'OBJECT' ||
          el.tagName === 'EMBED' ||
          el.tagName === 'STYLE' ||
          el.tagName === 'LINK'
        ) {
          el.remove();
          continue;
        }
        if (!ALLOWED_TAGS.has(el.tagName)) {
          // Unwrap unknown element while keeping its text/children
          sanitizeNode(el);
          const frag = doc.createDocumentFragment();
          while (el.firstChild) {
            frag.appendChild(el.firstChild);
          }
          el.replaceWith(frag);
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (!ALLOWED_ATTRS.has(name)) {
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
  return doc.body.innerHTML;
}

export const SAMPLE_DOCS_THEORY_HTML = `
<h1 style="font-size: 26px; font-weight: 800; color: #11183c; margin-bottom: 8px;">1. Topic Particle は (wa) — Core Sentence Pattern</h1>
<p style="font-size: 15px; color: #475569; line-height: 1.75; margin-bottom: 16px;">In Japanese, the particle <strong style="color: #0b5fff;">は</strong> (written with Hiragana <em>ha</em>, pronounced <strong>&ldquo;wa&rdquo;</strong>) marks the main topic of a sentence.</p>

<div data-theory-row="true" style="border: 1px solid #bbf7d0; border-left: 5px solid #58cc02; background-color: #f6fde8; border-radius: 14px; padding: 14px 18px; margin: 14px 0;">
  <h3 style="font-size: 16px; font-weight: 800; color: #14532d; margin-bottom: 4px;">Key Grammar Formula</h3>
  <p style="font-size: 15px; color: #11183c; margin: 0;"><strong>[Topic Noun] + は + [Predicate / Noun / Adjective] + です。</strong></p>
</div>

<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 18px 0;" />

<h2 style="font-size: 20px; font-weight: 800; color: #11183c; margin-bottom: 10px;">2. Affirmative &amp; Negative Examples Table</h2>
<table style="width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 14px;">
  <thead>
    <tr>
      <th style="background-color: #adff2f; color: #11183c; border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; font-weight: 800;">Japanese Sentence</th>
      <th style="background-color: #adff2f; color: #11183c; border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; font-weight: 800;">Romaji Reading</th>
      <th style="background-color: #adff2f; color: #11183c; border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; font-weight: 800;">Meaning</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px; font-weight: 700;">わたし<span style="color: #0b5fff;">は</span> がくせい です。</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px;">Watashi <strong>wa</strong> gakusei desu.</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px;">I am a student.</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px; font-weight: 700;">たなかさん<span style="color: #0b5fff;">は</span> せんせい です。</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px;">Tanaka-san <strong>wa</strong> sensei desu.</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px;">Mr. Tanaka is a teacher.</td>
    </tr>
    <tr>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px; font-weight: 700;">これ<span style="color: #ea596f;">は</span> コーヒー ではありません。</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px;">Kore <strong>wa</strong> koohii dewa arimasen.</td>
      <td style="border: 1px solid #cbd5e1; padding: 10px 12px;">This is not coffee.</td>
    </tr>
  </tbody>
</table>

<div data-theory-row="true" style="border: 1px solid #bfdbfe; border-left: 5px solid #0b5fff; background-color: #eff6ff; border-radius: 14px; padding: 14px 18px; margin: 16px 0;">
  <h3 style="font-size: 15px; font-weight: 800; color: #1e3a8a; margin-bottom: 4px;">Pronunciation Note</h3>
  <p style="font-size: 14px; color: #1e293b; margin: 0;">When <strong>は</strong> is inside a word (like <em>はな — flower</em>), pronounce it <strong>&ldquo;ha&rdquo;</strong>. Only as a particle is it pronounced <strong>&ldquo;wa&rdquo;</strong>.</p>
</div>
`.trim();

export function TheoryRichContentRenderer({
  documentHtml,
  blocks = [],
  summary,
}: {
  documentHtml?: string;
  blocks?: LegacyTheoryBlock[];
  summary?: string;
}) {
  const safeHtml = sanitizeTheoryHtml(documentHtml);

  if (safeHtml) {
    return (
      <div
        className="theory-docs-content max-w-none text-sm leading-relaxed text-[#11183C] [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_hr]:my-4 [&_hr]:border-slate-200 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2.5 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2.5 [&_th]:font-extrabold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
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
