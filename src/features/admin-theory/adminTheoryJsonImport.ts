export interface ImportedTheoryDocument {
  title: string;
  summary: string;
  documentHtml: string;
  displayOrder?: number;
  status?: 'PUBLISHED' | 'DRAFT';
  levelNumber?: number;
}

export interface TheoryJsonImportResult {
  theory: ImportedTheoryDocument | null;
  errors: string[];
}

export const SAMPLE_THEORY_JSON = {
  title: 'Chapter JSON — Kanji Writing Grid (一)',
  summary:
    'Imported theory chapter supporting HTML, tables, and Inline SVG Kanji Writing Grids & Stroke Order diagrams.',
  displayOrder: 1,
  status: 'PUBLISHED',
  pages: [
    '<h1>一 (One / First)</h1><p><strong>Meaning:</strong> One · <strong>Strokes:</strong> 1</p><div style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; margin: 12px 0;"><svg viewBox="0 0 100 100" width="96" height="96" xmlns="http://www.w3.org/2000/svg"><defs><marker id="stroke-arrow-1" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#0b6477"/></marker></defs><rect x="1" y="1" width="98" height="98" fill="#ffffff" stroke="#9fb1bc" stroke-width="1.5"/><line x1="50" y1="0" x2="50" y2="100" stroke="#d5dee4" stroke-width="1"/><line x1="0" y1="50" x2="100" y2="50" stroke="#d5dee4" stroke-width="1"/><path d="M18 50 Q50 48 82 50" fill="none" stroke="#c2cbd1" stroke-width="5" stroke-linecap="round"/><line x1="20" y1="58" x2="78" y2="58" stroke="#0b6477" stroke-width="1.5" marker-end="url(#stroke-arrow-1)"/><text x="14" y="42" font-size="11" font-weight="700" fill="#0b6477">1</text></svg><svg viewBox="0 0 100 100" width="96" height="96" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="98" height="98" fill="#ffffff" stroke="#9fb1bc" stroke-width="1.5"/><line x1="50" y1="0" x2="50" y2="100" stroke="#d5dee4" stroke-width="1"/><line x1="0" y1="50" x2="100" y2="50" stroke="#d5dee4" stroke-width="1"/><path d="M18 50 Q50 48 82 50" fill="none" stroke="#c2cbd1" stroke-width="5" stroke-linecap="round"/></svg></div>',
    '<h2>Practice</h2><p>Use pages or documentHtml for rich explanations, tables, and Inline SVG diagrams.</p>',
  ],
};

const THEORY_PAGE_BREAK = '<hr data-theory-page-break="true" />';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const record = asRecord(value);
  if (!record) return '';
  return (
    asText(record.si) ||
    asText(record.en) ||
    asText(record.ja) ||
    asText(record.text) ||
    asText(record.value)
  );
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function looksLikeHtmlOrSvg(value: string): boolean {
  return /<\s*(?:!doctype|html|head|body|style|svg|g|path|rect|line|circle|ellipse|polygon|polyline|defs|div|p|span|h[1-6]|table|thead|tbody|tr|td|th|ul|ol|li|section|article|header|footer|figure|blockquote|hr|br|strong|em|b|i|ruby)\b/i.test(
    value,
  );
}

function textOrHtmlParagraph(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (looksLikeHtmlOrSvg(trimmed)) return trimmed;
  return `<p>${escapeHtml(trimmed)}</p>`;
}

function extractInlineStyleBlock(record: Record<string, unknown>): string {
  const rawCss =
    (typeof record.css === 'string' && record.css.trim()) ||
    (typeof record.styles === 'string' && record.styles.trim()) ||
    (typeof record.style === 'string' && record.style.includes('{') && record.style.trim()) ||
    (Array.isArray(record.styles)
      ? record.styles
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
          .join('\n')
      : '');
  if (!rawCss) return '';
  return /^<style[\s>]/i.test(rawCss) ? rawCss : `<style>${rawCss}</style>`;
}

function htmlFromTableBlock(record: Record<string, unknown>, heading: string): string {
  const headers = Array.isArray(record.headers) ? record.headers : [];
  const rows = Array.isArray(record.rows) ? record.rows : [];
  const thead =
    headers.length > 0
      ? `<thead><tr>${headers
          .map((cell) => {
            const cellStr = asText(cell);
            return `<th>${looksLikeHtmlOrSvg(cellStr) ? cellStr : escapeHtml(cellStr)}</th>`;
          })
          .join('')}</tr></thead>`
      : '';
  const tbody =
    rows.length > 0
      ? `<tbody>${rows
          .map((row) => {
            const cells = Array.isArray(row) ? row : [row];
            return `<tr>${cells
              .map((cell) => {
                const cellStr = asText(cell);
                return `<td>${looksLikeHtmlOrSvg(cellStr) ? cellStr : escapeHtml(cellStr)}</td>`;
              })
              .join('')}</tr>`;
          })
          .join('')}</tbody>`
      : '';
  if (!thead && !tbody) return '';
  return `${heading ? `<h3>${escapeHtml(heading)}</h3>` : ''}<table>${thead}${tbody}</table>`;
}

function htmlFromBlocks(blocks: unknown): string {
  if (!Array.isArray(blocks)) return '';
  return blocks
    .map((block) => {
      if (typeof block === 'string') {
        return textOrHtmlParagraph(block);
      }
      const record = asRecord(block);
      if (!record) {
        const text = asText(block);
        return text ? textOrHtmlParagraph(text) : '';
      }

      const styleTag = extractInlineStyleBlock(record);
      const heading = asText(record.heading) || asText(record.title) || asText(record.label);
      const type = asText(record.type).toLowerCase();

      if (type === 'table' || Array.isArray(record.headers) || Array.isArray(record.rows)) {
        const tbl = htmlFromTableBlock(record, heading);
        if (tbl) return `${styleTag}${tbl}`;
      }

      if (type === 'heading' || type === 'h1' || type === 'h2' || type === 'h3') {
        const hText = heading || asText(record.text) || asText(record.content);
        const tag = type === 'h1' ? 'h1' : type === 'h3' ? 'h3' : 'h2';
        return hText
          ? `${styleTag}<${tag}>${looksLikeHtmlOrSvg(hText) ? hText : escapeHtml(hText)}</${tag}>`
          : styleTag;
      }

      const svgArrayHtml = Array.isArray(record.svgs)
        ? record.svgs.map(asText).filter(Boolean).join('')
        : Array.isArray(record.grids)
          ? record.grids.map(asText).filter(Boolean).join('')
          : '';

      const explicitHtml =
        asText(record.documentHtml) ||
        asText(record.html) ||
        asText(record.contentHtml) ||
        asText(record.bodyHtml) ||
        asText(record.svgHtml) ||
        asText(record.svg) ||
        asText(record.diagramSvg) ||
        asText(record.diagram) ||
        asText(record.gridHtml) ||
        asText(record.writingGrid) ||
        svgArrayHtml;

      const nestedHtml =
        htmlFromPages(record.pages) ||
        htmlFromBlocks(record.blocks) ||
        htmlFromBlocks(record.sections) ||
        htmlFromBlocks(record.items);

      if (explicitHtml || nestedHtml) {
        const combined = `${explicitHtml}${nestedHtml}`;
        const alreadyHasHeading =
          !heading || (combined.includes(heading) && /<\s*h[1-6]\b/i.test(combined));
        return `${styleTag}${alreadyHasHeading ? '' : `<h3>${escapeHtml(heading)}</h3>`}${combined}`;
      }

      const text = asText(record.content) || asText(record.body) || asText(record.text);
      if (text && looksLikeHtmlOrSvg(text)) {
        const alreadyHasHeading =
          !heading || (text.includes(heading) && /<\s*h[1-6]\b/i.test(text));
        return `${styleTag}${alreadyHasHeading ? '' : `<h3>${escapeHtml(heading)}</h3>`}${text}`;
      }

      return `${styleTag}${heading ? `<h3>${escapeHtml(heading)}</h3>` : ''}${
        text ? `<p>${escapeHtml(text)}</p>` : ''
      }`;
    })
    .filter(Boolean)
    .join('');
}

function htmlFromPages(pages: unknown): string {
  if (!Array.isArray(pages)) return '';
  return pages
    .map((page) => {
      if (typeof page === 'string') return page.trim();
      const record = asRecord(page);
      if (!record) return '';
      const styleTag = extractInlineStyleBlock(record);
      const pageHeading = asText(record.heading) || asText(record.title);
      const rawBody =
        asText(record.documentHtml) ||
        asText(record.html) ||
        asText(record.contentHtml) ||
        asText(record.bodyHtml) ||
        asText(record.svgHtml) ||
        asText(record.svg) ||
        (looksLikeHtmlOrSvg(asText(record.content))
          ? asText(record.content)
          : textOrHtmlParagraph(asText(record.content))) ||
        htmlFromBlocks(record.blocks) ||
        htmlFromBlocks(record.sections) ||
        htmlFromBlocks(record.items);
      if (!rawBody) return '';
      const needsHeading =
        pageHeading && !(rawBody.includes(pageHeading) && /<\s*h[1-6]\b/i.test(rawBody));
      return `${styleTag}${needsHeading ? `<h2>${escapeHtml(pageHeading)}</h2>` : ''}${rawBody}`;
    })
    .filter(Boolean)
    .join(THEORY_PAGE_BREAK);
}

function extractBodyFromPayload(payload: Record<string, unknown>): string {
  const styleTag = extractInlineStyleBlock(payload);
  const directHtml =
    asText(payload.documentHtml) ||
    asText(payload.html) ||
    asText(payload.contentHtml) ||
    asText(payload.bodyHtml) ||
    asText(payload.svgHtml) ||
    asText(payload.svg);

  const contentField = payload.content ?? payload.body;
  const contentHtml = Array.isArray(contentField)
    ? htmlFromBlocks(contentField)
    : typeof contentField === 'string' && contentField.trim()
      ? textOrHtmlParagraph(contentField)
      : '';

  const body =
    directHtml ||
    htmlFromPages(payload.pages) ||
    contentHtml ||
    htmlFromBlocks(payload.blocks) ||
    htmlFromBlocks(payload.sections) ||
    htmlFromPages(payload.chapters) ||
    htmlFromPages(payload.lessons) ||
    htmlFromBlocks(payload.kanjiList) ||
    htmlFromBlocks(payload.kanji) ||
    htmlFromBlocks(payload.items);

  return body ? `${styleTag}${body}` : '';
}

function unwrapTheoryPayload(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) {
    const records = raw
      .map(asRecord)
      .filter((item): item is Record<string, unknown> => Boolean(item));
    if (records.length === 0) return null;
    if (records.length === 1) return records[0] ?? null;
    const first = records[0]!;
    const mergedPages = records
      .map((rec) => {
        const recTitle = asText(rec.title) || asText(rec.name) || asText(rec.kanji);
        const recBody = extractBodyFromPayload(rec);
        if (!recBody) return '';
        const hasTitle = recTitle && recBody.includes(recTitle);
        return `${recTitle && !hasTitle ? `<h2>${escapeHtml(recTitle)}</h2>` : ''}${recBody}`;
      })
      .filter(Boolean);
    return {
      ...first,
      documentHtml: mergedPages.join(THEORY_PAGE_BREAK),
    };
  }
  const record = asRecord(raw);
  if (!record) return null;
  return (
    asRecord(record.theory) ||
    asRecord(record.document) ||
    asRecord(record.theoryDocument) ||
    asRecord(record.lesson) ||
    asRecord(record.chapter) ||
    asRecord(record.data) ||
    record
  );
}

export function parseTheoryJson(text: string): TheoryJsonImportResult {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { theory: null, errors: ['JSON is not valid.'] };
  }

  const payload = unwrapTheoryPayload(parsed);
  if (!payload) {
    return { theory: null, errors: ['JSON must be a theory object, or { "theory": { ... } }.'] };
  }

  const kanjiChar = typeof payload.kanji === 'string' ? payload.kanji.trim() : '';
  const meaningText = asText(payload.meaning);
  const title =
    asText(payload.title) ||
    asText(payload.name) ||
    asText(payload.chapterTitle) ||
    asText(payload.lessonTitle) ||
    asText(payload.heading) ||
    (kanjiChar ? `${kanjiChar}${meaningText ? ` — ${meaningText}` : ''}` : '');
  const summary =
    asText(payload.summary) ||
    asText(payload.subtitle) ||
    asText(payload.description) ||
    asText(payload.notes);
  const documentHtml = extractBodyFromPayload(payload);

  if (!title) errors.push('title is required.');
  if (!documentHtml) {
    errors.push('Add documentHtml, html, content, pages, or blocks for the theory body.');
  }

  const displayOrderRaw = payload.displayOrder ?? payload.chapterOrder ?? payload.order;
  const displayOrder =
    typeof displayOrderRaw === 'number'
      ? displayOrderRaw
      : Number.parseInt(asText(displayOrderRaw), 10);
  const levelRaw = payload.levelNumber ?? payload.level;
  const levelNumber =
    typeof levelRaw === 'number' ? levelRaw : Number.parseInt(asText(levelRaw), 10);
  const statusText = asText(payload.status).toUpperCase();
  const status = statusText === 'PUBLISHED' || statusText === 'DRAFT' ? statusText : undefined;

  if (errors.length > 0) return { theory: null, errors };

  return {
    theory: {
      title,
      summary,
      documentHtml,
      displayOrder: Number.isFinite(displayOrder) && displayOrder > 0 ? displayOrder : undefined,
      status,
      levelNumber:
        Number.isFinite(levelNumber) && levelNumber > 0 ? Math.round(levelNumber) : undefined,
    },
    errors: [],
  };
}

export function downloadSampleTheoryJson() {
  const blob = new Blob([JSON.stringify(SAMPLE_THEORY_JSON, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'knowmili-theory-sample.json';
  link.click();
  URL.revokeObjectURL(url);
}
