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
  title: 'Chapter JSON — Greetings',
  summary: 'Imported theory chapter created from a JSON file or JSON code.',
  displayOrder: 2,
  status: 'DRAFT',
  pages: [
    '<h1>Greetings</h1><p>おはようございます is a polite morning greeting.</p>',
    '<h2>Practice</h2><p>Use this page for examples, notes, and tables.</p>',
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
    asText(record.en) ||
    asText(record.ja) ||
    asText(record.si) ||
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

function htmlFromBlocks(blocks: unknown): string {
  if (!Array.isArray(blocks)) return '';
  return blocks
    .map((block) => {
      const record = asRecord(block);
      if (!record) {
        const text = asText(block);
        return text ? `<p>${escapeHtml(text)}</p>` : '';
      }
      const heading = asText(record.heading) || asText(record.title) || asText(record.label);
      const text = asText(record.text) || asText(record.content) || asText(record.html);
      const type = asText(record.type).toLowerCase();
      if (type === 'heading' || type === 'h1' || type === 'h2') {
        return `<h2>${escapeHtml(heading || text)}</h2>`;
      }
      if (asText(record.html)) return asText(record.html);
      return `${heading ? `<h3>${escapeHtml(heading)}</h3>` : ''}${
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
      return (
        asText(record.documentHtml) ||
        asText(record.html) ||
        asText(record.content) ||
        htmlFromBlocks(record.blocks)
      );
    })
    .filter(Boolean)
    .join(THEORY_PAGE_BREAK);
}

function unwrapTheoryPayload(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) {
    return asRecord(raw[0]);
  }
  const record = asRecord(raw);
  if (!record) return null;
  return (
    asRecord(record.theory) ||
    asRecord(record.document) ||
    asRecord(record.theoryDocument) ||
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

  const title = asText(payload.title) || asText(payload.name) || asText(payload.chapterTitle);
  const summary = asText(payload.summary) || asText(payload.subtitle) || asText(payload.description);
  const documentHtml =
    asText(payload.documentHtml) ||
    asText(payload.html) ||
    asText(payload.contentHtml) ||
    asText(payload.content) ||
    htmlFromPages(payload.pages) ||
    htmlFromBlocks(payload.blocks) ||
    htmlFromBlocks(payload.sections);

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
      levelNumber: Number.isFinite(levelNumber) && levelNumber > 0 ? Math.round(levelNumber) : undefined,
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
