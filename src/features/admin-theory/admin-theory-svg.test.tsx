import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { parseTheoryJson } from './adminTheoryJsonImport';
import { sanitizeTheoryHtml, TheoryRichContentRenderer } from './theoryDocShared';
import { AdminTheoryEditorPage } from './AdminTheoryEditorPage';
import { applyTheorySearchMarks } from '@/features/student-dashboard/theoryHighlight';

function makeKanjiBoxSvg(opts: {
  mode: 'trace-first' | 'trace' | 'model' | 'empty';
  idSuffix?: string;
}) {
  const arrowId = `arrow-${opts.idSuffix ?? '1'}`;
  const defs =
    opts.mode === 'trace-first'
      ? `<defs><marker id="${arrowId}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="#0b6477"/></marker></defs>`
      : '';
  const strokePath =
    opts.mode === 'trace-first' || opts.mode === 'trace'
      ? '<path d="M 16 50 Q 50 48 84 50" fill="none" stroke="#bfc8ce" stroke-width="4.5" stroke-linecap="round"/>'
      : opts.mode === 'model'
        ? '<path d="M 16 50 Q 50 48 84 50" fill="none" stroke="#102437" stroke-width="5" stroke-linecap="round"/>'
        : '';
  const guide =
    opts.mode === 'trace-first'
      ? `<rect x="15" y="53" width="68" height="4" fill="none" stroke="#365368" stroke-width="1.4"/><line x1="18" y1="62" x2="80" y2="62" stroke="#0b6477" stroke-width="1.5" marker-end="url(#${arrowId})"/><text x="14" y="40" font-size="11" font-weight="700" fill="#0b6477">1</text>`
      : '';

  return `<svg viewBox="0 0 100 100" width="96" height="96" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="98" height="98" fill="#ffffff" stroke="#9fb1bc" stroke-width="1.5"/><line x1="50" y1="0" x2="50" y2="100" stroke="#d5dee4" stroke-width="1" stroke-dasharray="2,0"/><line x1="0" y1="50" x2="100" y2="50" stroke="#d5dee4" stroke-width="1"/>${defs}${strokePath}${guide}</svg>`;
}

function buildFullKanjiWorksheetJson() {
  const rowA = [
    makeKanjiBoxSvg({ mode: 'trace-first', idSuffix: 'a1' }),
    ...Array.from({ length: 5 }, () => makeKanjiBoxSvg({ mode: 'trace' })),
  ].join('');

  const rowB = [
    makeKanjiBoxSvg({ mode: 'model' }),
    ...Array.from({ length: 5 }, () => makeKanjiBoxSvg({ mode: 'empty' })),
  ].join('');

  const rowC = Array.from({ length: 12 }, () => makeKanjiBoxSvg({ mode: 'empty' })).join('');

  const html = `
    <style>
      .kanji-sheet { border-top: 2px solid #0e6b8c; padding-top: 10px; color: #102437; }
      .kanji-heading { color: #0b6477; font-weight: 700; margin: 14px 0 8px; }
      .kanji-grid-6 { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
    </style>
    <div class="kanji-sheet">
      <p><strong>අර්ථය:</strong> එක / පළමු &nbsp;&nbsp; <strong>stroke ගණන:</strong> 1</p>
      <p><strong>නිවැරදි කරන්න:</strong> ඉර දෙකක් හෝ සිරස් ඉරක් නොඅඳින්න. කොටුවේ දෙපස සමාන හිස් ඉඩක් තබන්න.</p>
      <p class="kanji-heading">A. අළු ආදර්ශය උඩින් නිවැරදි අනුපිළිවෙළට ලියන්න.</p>
      <div class="kanji-grid-6" style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px;">${rowA}</div>
      <p class="kanji-heading">B. පළමු ආදර්ශය බලා ඉතිරි කොටු පහේ ලියන්න.</p>
      <div class="kanji-grid-6" style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px;">${rowB}</div>
      <p class="kanji-heading">C. මතකයෙන් ලියන්න — ආදර්ශය නොබලන්න.</p>
      <div class="kanji-grid-6" style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px;">${rowC}</div>
      <p class="kanji-heading">D. වචන සහ කියවීම් පුහුණු කරන්න</p>
      <ol><li>එක ලෙස කන්ජිය ලියන්න. ____________________</li></ol>
    </div>
  `;

  return JSON.stringify({
    title: 'Kanji Writing Practice — 一 (එක / පළමු)',
    summary: 'Inline SVG Kanji writing grids and stroke order practice sheet.',
    displayOrder: 1,
    status: 'PUBLISHED',
    documentHtml: html,
  });
}

describe('Course Theory Inline SVG Kanji Writing Grids & Stroke Order Diagrams', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves Inline SVG Kanji writing grids, stroke order markers, flex/grid styles, and scoped CSS while blocking XSS', () => {
    const rawJson = buildFullKanjiWorksheetJson();
    const parsed = parseTheoryJson(rawJson);

    expect(parsed.errors).toEqual([]);
    expect(parsed.theory).not.toBeNull();

    const sanitizedOnce = sanitizeTheoryHtml(
      `${parsed.theory!.documentHtml}<svg width="80" height="80" onload="alert(1)"><script>alert(2)</script><path d="M10 40 L70 40" stroke="#111" onclick="evil()"/><use href="https://evil.example/x.svg#a"/></svg>`,
    );
    const sanitizedTwice = sanitizeTheoryHtml(sanitizedOnce);

    // Idempotent across repeated saves/loads
    expect(sanitizedTwice).toBe(sanitizedOnce);

    // 24 worksheet Kanji SVG boxes + 1 extra test SVG = 25 <svg> elements
    const container = document.createElement('div');
    container.innerHTML = sanitizedOnce;
    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(25);

    // Preserves viewBox (and auto-adds viewBox="0 0 80 80" on the fixed-px SVG without viewBox)
    expect(svgs[0]?.getAttribute('viewBox')).toBe('0 0 100 100');
    expect(svgs[24]?.getAttribute('viewBox')).toBe('0 0 80 80');

    // Preserves SVG child primitives & marker references
    expect(container.querySelectorAll('rect').length).toBeGreaterThanOrEqual(25);
    expect(container.querySelectorAll('line').length).toBeGreaterThanOrEqual(48);
    expect(container.querySelectorAll('path').length).toBeGreaterThanOrEqual(8);
    expect(container.querySelector('marker#arrow-a1')).not.toBeNull();
    expect(sanitizedOnce).toContain('marker-end="url(#arrow-a1)"');

    // Preserves CSS Grid layout styles and scopes <style> block to .theory-docs-scope
    expect(sanitizedOnce).toContain('grid-template-columns: repeat(6, minmax(0, 1fr))');
    expect(sanitizedOnce).toContain('.theory-docs-scope .kanji-grid-6');

    // Strips XSS vectors & external <use href>
    expect(sanitizedOnce).not.toContain('<script');
    expect(sanitizedOnce).not.toContain('onload=');
    expect(sanitizedOnce).not.toContain('onclick=');
    expect(sanitizedOnce).not.toContain('evil.example');
  });

  it('does not HTML-escape Inline SVG inside JSON blocks, content, or svg fields', () => {
    const jsonWithBlocks = JSON.stringify({
      title: 'Stroke Order Blocks',
      blocks: [
        {
          heading: 'Stroke 1',
          svg: '<svg viewBox="0 0 100 100" width="90" height="90"><rect x="1" y="1" width="98" height="98" fill="none" stroke="#94a3b8"/><path d="M20 50 L80 50" stroke="#0f172a" stroke-width="5"/></svg>',
        },
        {
          heading: 'Practice Row',
          content:
            '<div style="display:flex;gap:8px;"><svg viewBox="0 0 100 100" width="90" height="90"><rect x="1" y="1" width="98" height="98" fill="none" stroke="#94a3b8"/></svg></div>',
        },
      ],
    });

    const parsed = parseTheoryJson(jsonWithBlocks);
    expect(parsed.errors).toEqual([]);
    expect(parsed.theory?.documentHtml).not.toContain('&lt;svg');

    const { container } = render(
      <TheoryRichContentRenderer documentHtml={parsed.theory?.documentHtml} />,
    );
    expect(container.querySelectorAll('svg').length).toBe(2);
    expect(container.querySelectorAll('path').length).toBe(1);

    // Theory search highlighting skips <style> and <svg><text> nodes cleanly
    const hits = applyTheorySearchMarks(container, 'Stroke');
    expect(hits).toBeGreaterThan(0);
    expect(container.querySelector('svg mark')).toBeNull();
  });

  it('imports a Kanji Writing Grid JSON file in AdminTheoryEditorPage and renders all 24 Inline SVG boxes on the A4 sheet', async () => {
    const savedPayloads: Array<Record<string, unknown>> = [];
    let storedDoc: Record<string, unknown> | null = null;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();

      if (url.endsWith('/admin/countries')) {
        return new Response(
          JSON.stringify([{ id: 'c-jp', code: 'JP', name: 'Japan', status: 'PUBLISHED' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/course-categories')) {
        return new Response(
          JSON.stringify([
            {
              id: 'cat-jlpt',
              title: 'JLPT Courses',
              ctaLink: '/courses/jlpt',
              countryCode: 'JP',
              status: 'PUBLISHED',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/category-pages')) {
        return new Response(
          JSON.stringify([
            {
              id: 'page-jlpt',
              categoryId: 'cat-jlpt',
              targetRoute: '/courses/jlpt',
              heading: 'JLPT',
              subCategories: [{ id: 'sub-n5', title: 'JLPT N5' }],
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/exam-levels')) {
        return new Response(
          JSON.stringify([{ subCategoryId: 'sub-n5', levelNumber: 1, levelTitle: 'Level 1' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/foundation/alphabet-practice')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/admin/exam-json-drive')) {
        return new Response(JSON.stringify({ drivePath: '' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/admin/theory') && method === 'GET') {
        return new Response(JSON.stringify(storedDoc ? [storedDoc] : []), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/admin/theory') && method === 'PUT') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        savedPayloads.push(body);
        storedDoc = { id: 'th-kanji-1', code: 'TH-001', version: 1, ...body };
        return new Response(JSON.stringify(storedDoc), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch;

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/theory/create']}>
          <AdminTheoryEditorPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // Select Country -> Course Category (auto-selects JLPT N5 & Level 1)
    const selects = await screen.findAllByRole('combobox');
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Japan \(JP\)/i })).toBeInTheDocument();
    });
    fireEvent.change(selects[0]!, { target: { value: 'JP' } });

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'JLPT Courses' })).toBeInTheDocument();
    });
    const selectsAfterCountry = screen.getAllByRole('combobox');
    fireEvent.change(selectsAfterCountry[1]!, { target: { value: 'cat-jlpt' } });

    const jsonCodeBtn = await screen.findByRole('button', { name: /JSON code/i });
    await waitFor(() => {
      expect(jsonCodeBtn).not.toBeDisabled();
    });
    fireEvent.click(jsonCodeBtn);

    const textarea = await screen.findByPlaceholderText(/Paste JSON here/i);
    fireEvent.change(textarea, { target: { value: buildFullKanjiWorksheetJson() } });

    fireEvent.click(screen.getByRole('button', { name: /Save and Run/i }));

    await waitFor(() => {
      expect(savedPayloads.length).toBe(1);
    });

    const savedHtml = String(savedPayloads[0]?.documentHtml ?? '');
    expect((savedHtml.match(/<svg\b/gi) ?? []).length).toBe(24);
    expect(savedHtml).toContain('marker-end="url(#arrow-a1)"');

    // Verify all 24 Inline SVG Kanji boxes render live inside the A4 editor sheet without being stripped by reflow
    await waitFor(() => {
      const editorPage = container.querySelector(
        '[aria-label="Google Docs style theory document editor page 1"]',
      );
      expect(editorPage?.querySelectorAll('svg').length).toBe(24);
    });
  });
});
