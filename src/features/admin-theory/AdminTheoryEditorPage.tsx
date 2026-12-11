import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  CheckCircle2,
  Columns,
  Eraser,
  ExternalLink,
  FilePlus2,
  FileText,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Palette,
  Plus,
  Redo2,
  Rows3,
  Save,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import {
  SAMPLE_DOCS_THEORY_HTML,
  broadcastTheoryUpdate,
  sanitizeTheoryHtml,
  type TheoryDocumentRecord,
} from './theoryDocShared';

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
}

interface CategoryPageOption {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{ id: string; title: string }>;
}

const FONT_FAMILIES = [
  { label: 'Inter (Default)', value: 'Inter, system-ui, sans-serif' },
  { label: 'Noto Sans JP (日本語)', value: '"Noto Sans JP", "Hiragino Sans", sans-serif' },
  { label: 'Georgia (Serif)', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Courier New (Mono)', value: '"Courier New", monospace' },
] as const;

const FONT_SIZES = [
  { label: '12 px', px: '12px' },
  { label: '14 px', px: '14px' },
  { label: '16 px', px: '16px' },
  { label: '18 px', px: '18px' },
  { label: '20 px', px: '20px' },
  { label: '24 px', px: '24px' },
  { label: '28 px', px: '28px' },
  { label: '34 px', px: '34px' },
] as const;

const TEXT_COLORS = [
  '#11183C',
  '#000000',
  '#475569',
  '#0B5FFF',
  '#16A34A',
  '#DC2626',
  '#D97706',
  '#7C3AED',
  '#DB2777',
  '#0D9488',
] as const;

const HIGHLIGHT_COLORS = [
  { label: 'None', hex: 'transparent' },
  { label: 'Yellow', hex: '#FEF08A' },
  { label: 'Lime', hex: '#ECFCCB' },
  { label: 'Sky', hex: '#DBEAFE' },
  { label: 'Mint', hex: '#DCFCE7' },
  { label: 'Amber', hex: '#FEF3C7' },
  { label: 'Rose', hex: '#FFE4E6' },
  { label: 'Lavender', hex: '#F3E8FF' },
] as const;

const ROW_THEMES = [
  {
    label: 'Clean White Row',
    bg: '#FFFFFF',
    border: '#CBD5E1',
    accent: '#11183C',
  },
  {
    label: 'Emerald Grammar Row',
    bg: '#F6FDE8',
    border: '#BBF7D0',
    accent: '#58CC02',
  },
  {
    label: 'Electric Blue Note Row',
    bg: '#EFF6FF',
    border: '#BFDBFE',
    accent: '#0B5FFF',
  },
  {
    label: 'Warm Amber Tip Row',
    bg: '#FFFBEB',
    border: '#FDE68A',
    accent: '#F59E0B',
  },
  {
    label: 'Coral Warning Row',
    bg: '#FFF1F2',
    border: '#FECDD3',
    accent: '#EA596F',
  },
] as const;

const TABLE_HEADER_COLORS = [
  { label: 'Lime', bg: '#ADFF2F', text: '#11183C' },
  { label: 'Blue', bg: '#0B5FFF', text: '#FFFFFF' },
  { label: 'Green', bg: '#58CC02', text: '#FFFFFF' },
  { label: 'Dark Navy', bg: '#11183C', text: '#FFFFFF' },
  { label: 'Soft Gray', bg: '#F1F5F9', text: '#11183C' },
  { label: 'Amber', bg: '#FEF3C7', text: '#92400E' },
] as const;

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

export function AdminTheoryEditorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);

  const requestedEditId = searchParams.get('id') ?? '';

  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [editingId, setEditingId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subCategoryId, setSubCategoryId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');

  // Toolbar active pickers
  const [selectedFont, setSelectedFont] = useState<string>(FONT_FAMILIES[0].value);
  const [selectedFontSize, setSelectedFontSize] = useState<string>('16px');
  const [activeTextColor, setActiveTextColor] = useState<string>('#11183C');
  const [activeHighlight, setActiveHighlight] = useState<string>('#FEF08A');
  const [showColorMenu, setShowColorMenu] = useState<'text' | 'highlight' | 'table' | 'row' | null>(
    null,
  );

  // Table builder state
  const [tableRows, setTableRows] = useState<number>(3);
  const [tableCols, setTableCols] = useState<number>(3);
  const [tableHeaderTheme, setTableHeaderTheme] = useState<(typeof TABLE_HEADER_COLORS)[number]>(
    TABLE_HEADER_COLORS[0],
  );

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const hydratedIdRef = useRef<string | null>(null);

  const { data: categories = [], isFetched: catsFetched } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [], isFetched: pagesFetched } = useQuery<CategoryPageOption[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as CategoryPageOption[];
    },
  });

  const { data: allTheories = [], isFetched: theoriesFetched } = useQuery<TheoryDocumentRecord[]>({
    queryKey: ['admin-theory'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as TheoryDocumentRecord[];
    },
  });

  // Sub-categories filtered by selected Course Category
  const subCategoriesForCategory = useMemo(() => {
    if (!categoryId) return [];
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return [];
    const catRoute = normalizeRoute(cat.ctaLink);
    const list: Array<{ id: string; title: string }> = [];
    const seen = new Set<string>();

    for (const page of categoryPages) {
      const matches =
        page.categoryId === cat.id || (catRoute && normalizeRoute(page.targetRoute) === catRoute);
      if (!matches) continue;
      for (const sub of page.subCategories ?? []) {
        if (!sub.id || seen.has(sub.id)) continue;
        seen.add(sub.id);
        list.push({ id: sub.id, title: sub.title });
      }
    }
    return list;
  }, [categories, categoryId, categoryPages]);

  const selectedCategoryObj = categories.find((c) => c.id === categoryId) ?? null;
  const selectedSubCategoryObj =
    subCategoriesForCategory.find((s) => s.id === subCategoryId) ?? null;

  // Existing theories belonging to the selected Course Category / Sub-Category
  const theoriesInCurrentSelection = useMemo(() => {
    return allTheories
      .filter((t) => {
        if (subCategoryId) return t.subCategoryId === subCategoryId;
        if (categoryId) return t.categoryId === categoryId;
        return true;
      })
      .sort((a, b) => (a.displayOrder ?? 1) - (b.displayOrder ?? 1));
  }, [allTheories, categoryId, subCategoryId]);

  const setEditorHtml = (html: string) => {
    if (editorRef.current) {
      editorRef.current.innerHTML = html;
    }
  };

  const loadTheoryIntoEditor = (doc: TheoryDocumentRecord) => {
    setEditingId(doc.id);
    setCategoryId(doc.categoryId ?? '');
    setSubCategoryId(doc.subCategoryId ?? '');
    setTitle(doc.title);
    setSummary(doc.summary ?? '');
    setDisplayOrder(doc.displayOrder ?? 1);
    setStatus(doc.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');

    if (doc.documentHtml?.trim()) {
      setEditorHtml(sanitizeTheoryHtml(doc.documentHtml));
    } else if (Array.isArray(doc.blocks) && doc.blocks.length > 0) {
      const converted = doc.blocks
        .map((b) => {
          const txt = b.text || b.content || '';
          if (b.type === 'Heading') return `<h2>${txt}</h2>`;
          return `<p>${txt}</p>`;
        })
        .join('');
      setEditorHtml(converted);
    } else {
      setEditorHtml('<p><br /></p>');
    }
    setFeedback(null);
  };

  const startFreshTheory = (keepCourseSelection = true) => {
    setEditingId('');
    if (!keepCourseSelection) {
      setCategoryId(categories[0]?.id ?? '');
      setSubCategoryId('');
    }
    setTitle('');
    setSummary('');
    setDisplayOrder(theoriesInCurrentSelection.length + 1);
    setStatus('PUBLISHED');
    setEditorHtml('<p style="font-size: 16px; color: #11183c;"><br /></p>');
    setSearchParams({}, { replace: true });
    setFeedback(null);
  };

  // Initial hydration (either editing ?id=... or selecting first Course Category & Sub-Category)
  useEffect(() => {
    if (!catsFetched || !pagesFetched || !theoriesFetched) return;

    if (requestedEditId && hydratedIdRef.current !== requestedEditId) {
      const target = allTheories.find((t) => t.id === requestedEditId);
      if (target) {
        loadTheoryIntoEditor(target);
        hydratedIdRef.current = requestedEditId;
        return;
      }
    }

    if (!hydratedIdRef.current) {
      const firstCat = categories[0];
      if (firstCat && !categoryId) {
        setCategoryId(firstCat.id);
        const catRoute = normalizeRoute(firstCat.ctaLink);
        const matchedPage = categoryPages.find(
          (p) =>
            p.categoryId === firstCat.id ||
            (catRoute && normalizeRoute(p.targetRoute) === catRoute),
        );
        const firstSub = matchedPage?.subCategories?.[0];
        if (firstSub) {
          setSubCategoryId(firstSub.id);
        }
      }
      if (editorRef.current && !editorRef.current.innerHTML.trim()) {
        setEditorHtml(SAMPLE_DOCS_THEORY_HTML);
        setTitle('Chapter 1 — Topic Particle は (wa) & Basic Sentences');
        setSummary('Core topic particle grammar rules, affirmative/negative table & pronunciation notes.');
      }
      hydratedIdRef.current = '__init__';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allTheories, categories, categoryPages, catsFetched, pagesFetched, requestedEditId, theoriesFetched]);

  // Selection saving & restoring helpers for Google Docs toolbar controls
  const saveCurrentSelection = () => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current && editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    if (typeof window === 'undefined' || !editorRef.current) return;
    editorRef.current.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    }
  };

  const execDocCmd = (command: string, value?: string) => {
    restoreSelection();
    try {
      document.execCommand('styleWithCSS', false, 'true');
      document.execCommand(command, false, value);
    } catch {
      // ignore unsupported commands
    }
    saveCurrentSelection();
  };

  const applyFontSizePx = (px: string) => {
    setSelectedFontSize(px);
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!editorRef.current?.contains(range.commonAncestorContainer)) return;

    if (range.collapsed) {
      // Insert a styled typing span at cursor
      const span = document.createElement('span');
      span.style.fontSize = px;
      span.innerHTML = '&#8203;';
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
      return;
    }

    const fragment = range.extractContents();
    const wrapper = document.createElement('span');
    wrapper.style.fontSize = px;
    wrapper.appendChild(fragment);
    range.insertNode(wrapper);
    sel.selectAllChildren(wrapper);
    saveCurrentSelection();
  };

  const applyBlockTag = (tag: string) => {
    execDocCmd('formatBlock', tag);
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    restoreSelection();
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      try {
        document.execCommand('insertHTML', false, htmlSnippet);
        saveCurrentSelection();
        return;
      } catch {
        // fallback below
      }
    }
    if (editorRef.current) {
      editorRef.current.insertAdjacentHTML('beforeend', htmlSnippet);
    }
  };

  const handleInsertSeparatedRow = (theme: (typeof ROW_THEMES)[number]) => {
    const html = `
      <div data-theory-row="true" style="border: 1px solid ${theme.border}; border-left: 5px solid ${theme.accent}; background-color: ${theme.bg}; border-radius: 14px; padding: 14px 18px; margin: 14px 0;">
        <h3 style="font-size: 16px; font-weight: 800; color: #11183c; margin: 0 0 6px 0;">Section Heading</h3>
        <p style="font-size: 14px; color: #334155; line-height: 1.7; margin: 0;">Write explanation, grammar pattern, or example sentences inside this separated row...</p>
      </div>
      <p><br /></p>
    `;
    insertHtmlAtCursor(html);
    setShowColorMenu(null);
  };

  const handleInsertDivider = () => {
    insertHtmlAtCursor(
      '<hr style="border: none; border-top: 2px solid #e2e8f0; margin: 18px 0;" /><p><br /></p>',
    );
  };

  const handleInsertTable = () => {
    const rCount = Math.min(15, Math.max(1, tableRows));
    const cCount = Math.min(8, Math.max(1, tableCols));

    const thCells = Array.from({ length: cCount })
      .map(
        (_, i) =>
          `<th style="background-color: ${tableHeaderTheme.bg}; color: ${tableHeaderTheme.text}; border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; font-weight: 800;">Column ${i + 1}</th>`,
      )
      .join('');

    const bodyRows = Array.from({ length: Math.max(1, rCount - 1) })
      .map(() => {
        const tds = Array.from({ length: cCount })
          .map(
            () =>
              '<td style="border: 1px solid #cbd5e1; padding: 10px 12px; color: #11183c;">Text</td>',
          )
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');

    const tableHtml = `
      <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 14px;">
        <thead><tr>${thCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
      </table>
      <p><br /></p>
    `;
    insertHtmlAtCursor(tableHtml);
    setShowColorMenu(null);
  };

  const findActiveTableElement = (): HTMLTableElement | null => {
    if (!editorRef.current) return null;
    const sel = window.getSelection();
    let node: Node | null =
      (sel && sel.anchorNode) || savedRangeRef.current?.commonAncestorContainer || null;
    while (node && node !== editorRef.current) {
      if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName === 'TABLE') {
        return node as HTMLTableElement;
      }
      node = node.parentNode;
    }
    // Fallback to last table in document
    const tables = editorRef.current.querySelectorAll('table');
    return (tables[tables.length - 1] as HTMLTableElement | undefined) ?? null;
  };

  const handleAddRowToActiveTable = () => {
    const tbl = findActiveTableElement();
    if (!tbl) return;
    const firstRow = tbl.rows[0];
    const cols = firstRow ? firstRow.cells.length : 3;
    const tbody = tbl.tBodies[0] ?? tbl.createTBody();
    const newRow = tbody.insertRow();
    for (let i = 0; i < cols; i += 1) {
      const cell = newRow.insertCell();
      cell.setAttribute('style', 'border: 1px solid #cbd5e1; padding: 10px 12px; color: #11183c;');
      cell.textContent = 'Text';
    }
  };

  const handleAddColumnToActiveTable = () => {
    const tbl = findActiveTableElement();
    if (!tbl) return;
    Array.from(tbl.rows).forEach((row, rIdx) => {
      if (rIdx === 0 && row.parentElement?.tagName === 'THEAD') {
        const th = document.createElement('th');
        const refTh = row.cells[0] as HTMLElement | undefined;
        th.setAttribute(
          'style',
          refTh?.getAttribute('style') ||
            'background-color: #adff2f; color: #11183c; border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; font-weight: 800;',
        );
        th.textContent = `Column ${row.cells.length + 1}`;
        row.appendChild(th);
      } else {
        const td = row.insertCell();
        td.setAttribute('style', 'border: 1px solid #cbd5e1; padding: 10px 12px; color: #11183c;');
        td.textContent = 'Text';
      }
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!categoryId) {
        throw new Error('Please select a Course Category first.');
      }
      if (!title.trim()) {
        throw new Error('Please enter a Theory Title.');
      }
      const rawHtml = editorRef.current?.innerHTML ?? '';
      const cleanHtml = sanitizeTheoryHtml(rawHtml);
      if (!cleanHtml || !editorRef.current?.textContent?.trim()) {
        throw new Error('Please write your theory content on the document page before saving.');
      }

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          title: title.trim(),
          summary: summary.trim(),
          categoryId,
          categoryTitle: selectedCategoryObj?.title ?? '',
          subCategoryId,
          subCategoryTitle: selectedSubCategoryObj?.title ?? '',
          category:
            selectedSubCategoryObj?.title || selectedCategoryObj?.title || 'THEORY',
          documentHtml: cleanHtml,
          displayOrder,
          status,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || 'Failed to save theory document');
      }
      return (await res.json()) as TheoryDocumentRecord;
    },
    onSuccess: async (saved) => {
      setEditingId(saved.id);
      setSearchParams({ id: saved.id }, { replace: true });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-theory'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-theory-options'] }),
        queryClient.invalidateQueries({ queryKey: ['public-theory-library'] }),
      ]);
      broadcastTheoryUpdate();
      setFeedback({
        type: 'success',
        text: `Saved "${saved.title}" under ${saved.subCategoryTitle || saved.categoryTitle || 'Theory Library'}! Visible immediately on the User Theory Library.`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete theory document');
      return res.json();
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-theory'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-theory-options'] }),
        queryClient.invalidateQueries({ queryKey: ['public-theory-library'] }),
      ]);
      broadcastTheoryUpdate();
      startFreshTheory(true);
      setFeedback({ type: 'success', text: 'Theory document deleted.' });
    },
  });

  const userTheoryPageUrl = authUser ? `/${authUser.id}/dashboard/theory` : '/guide';

  return (
    <div className="space-y-4">
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-black uppercase">
            <BookOpen className="h-3.5 w-3.5" />
            Content Management • Rich Theory Studio
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">
            Create &amp; Design Course Theory
          </h1>
          <p className="text-xs text-slate-500">
            Select Course Category &amp; Sub-Category, then design complete Google Docs–style theory
            chapters with headings, separated rows, fonts, colors, and tables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={userTheoryPageUrl}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-[#0B5FFF] shadow-2xs hover:bg-slate-50"
          >
            <span>Open User Theory Page</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <Button
            type="button"
            variant="outline"
            onClick={() => startFreshTheory(true)}
            className="h-10 rounded-xl bg-white text-xs font-extrabold"
          >
            <FilePlus2 className="mr-1.5 h-4 w-4" />
            + New Theory in Sub-Category
          </Button>

          <Button
            type="button"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            className="h-10 rounded-xl bg-black px-5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending
              ? 'Saving...'
              : editingId
                ? 'Update Theory Document'
                : 'Publish Theory Document'}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-[#2E7D1B]'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Course Category & Sub-Category Selector + Chapter Switcher */}
      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              1. Course Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => {
                const nextCatId = e.target.value;
                setCategoryId(nextCatId);
                const cat = categories.find((c) => c.id === nextCatId);
                const catRoute = normalizeRoute(cat?.ctaLink);
                const page = categoryPages.find(
                  (p) =>
                    p.categoryId === nextCatId ||
                    (catRoute && normalizeRoute(p.targetRoute) === catRoute),
                );
                setSubCategoryId(page?.subCategories?.[0]?.id ?? '');
              }}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
            >
              <option value="">-- Select Course Category --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              2. Sub-Category / Level
            </label>
            <select
              value={subCategoryId}
              onChange={(e) => setSubCategoryId(e.target.value)}
              disabled={!categoryId}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C] disabled:opacity-50"
            >
              <option value="">
                {categoryId
                  ? `-- Entire "${selectedCategoryObj?.title ?? 'Category'}" --`
                  : '-- Select Course Category First --'}
              </option>
              {subCategoriesForCategory.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.title}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Chapter Order #
            </label>
            <input
              type="number"
              min={1}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Math.max(1, Number(e.target.value) || 1))}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
        </div>

        {/* Document Title & Subtitle */}
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-7">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Theory Document Title *
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chapter 1 — Particles は, が, を & Sentence Structure"
              className="h-10 w-full rounded-xl bg-slate-50 px-3.5 text-sm font-extrabold text-[#11183C]"
            />
          </div>

          <div className="md:col-span-5">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Short Summary / Subtitle (Optional)
            </label>
            <input
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Brief overview shown under the chapter title..."
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs"
            />
          </div>
        </div>

        {/* Existing Theories Strip for Quick Theory-by-Theory Switching */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold uppercase text-slate-400">
              Theories in {selectedSubCategoryObj?.title || selectedCategoryObj?.title || 'Course'}{' '}
              ({theoriesInCurrentSelection.length}):
            </span>
            {theoriesInCurrentSelection.map((item, idx) => {
              const isActive = item.id === editingId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    loadTheoryIntoEditor(item);
                    setSearchParams({ id: item.id }, { replace: true });
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1 text-xs font-extrabold transition ${
                    isActive
                      ? 'bg-black text-[#ADFF2F]'
                      : 'bg-slate-100 text-slate-700 hover:bg-[#F6FDE8]'
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  <span>
                    {idx + 1}. {item.title}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => startFreshTheory(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-[#F6FDE8] px-3 py-1 text-xs font-extrabold text-black hover:bg-[#ADFF2F]"
            >
              <Plus className="h-3 w-3" />
              <span>Create Next Theory</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditorHtml(SAMPLE_DOCS_THEORY_HTML)}
              className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
            >
              <Wand2 className="h-3 w-3" />
              Load Sample Docs Layout
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => deleteMutation.mutate(editingId)}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {/* GOOGLE DOCS WORKSPACE: Sticky Formatting Ribbon + White A4 Document Sheet */}
      <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-[#F1F3F4] shadow-md">
        {/* Google Docs Formatting Toolbar */}
        <div className="sticky top-0 z-20 flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
          {/* Undo / Redo */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('undo')}
            title="Undo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('redo')}
            title="Redo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          {/* Heading / Block Format */}
          <select
            aria-label="Heading style"
            defaultValue="P"
            onChange={(e) => applyBlockTag(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-[#11183C]"
          >
            <option value="P">Normal text</option>
            <option value="H1">Heading 1 (Large)</option>
            <option value="H2">Heading 2 (Section)</option>
            <option value="H3">Heading 3 (Sub-heading)</option>
            <option value="BLOCKQUOTE">Quote / Example</option>
          </select>

          {/* Font Family */}
          <select
            aria-label="Font family"
            value={selectedFont}
            onChange={(e) => {
              setSelectedFont(e.target.value);
              execDocCmd('fontName', e.target.value);
            }}
            className="h-8 max-w-[155px] rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-[#11183C]"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f.label} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>

          {/* Font Size */}
          <select
            aria-label="Font size"
            value={selectedFontSize}
            onChange={(e) => applyFontSizePx(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-bold text-[#11183C]"
          >
            {FONT_SIZES.map((s) => (
              <option key={s.px} value={s.px}>
                {s.label}
              </option>
            ))}
          </select>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          {/* Bold, Italic, Underline, Strikethrough */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('bold')}
            title="Bold (Ctrl+B)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100"
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('italic')}
            title="Italic (Ctrl+I)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100"
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('underline')}
            title="Underline (Ctrl+U)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100"
          >
            <Underline className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('strikeThrough')}
            title="Strikethrough"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100"
          >
            <Strikethrough className="h-4 w-4" />
          </button>

          {/* Text Color Popover */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowColorMenu((m) => (m === 'text' ? null : 'text'))}
              title="Text Color"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-black text-slate-800 hover:bg-slate-100"
            >
              <Palette className="h-3.5 w-3.5" />
              <span
                className="h-2.5 w-4 rounded-xs border border-slate-300"
                style={{ backgroundColor: activeTextColor }}
              />
            </button>
            {showColorMenu === 'text' && (
              <div className="absolute top-10 left-0 z-30 w-52 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">Text Color</p>
                <div className="grid grid-cols-5 gap-1.5">
                  {TEXT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setActiveTextColor(hex);
                        execDocCmd('foreColor', hex);
                        setShowColorMenu(null);
                      }}
                      className="h-7 w-7 rounded-full border border-slate-200 transition hover:scale-110"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="text-[11px] font-bold text-slate-600">Custom:</span>
                  <input
                    type="color"
                    value={activeTextColor}
                    onChange={(e) => {
                      setActiveTextColor(e.target.value);
                      execDocCmd('foreColor', e.target.value);
                    }}
                    className="h-7 w-10 cursor-pointer rounded"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Highlight / Background Color Popover */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowColorMenu((m) => (m === 'highlight' ? null : 'highlight'))}
              title="Highlight / Background Color"
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              <Highlighter className="h-3.5 w-3.5" />
              <span
                className="h-2.5 w-4 rounded-xs border border-slate-300"
                style={{
                  backgroundColor:
                    activeHighlight === 'transparent' ? '#FFFFFF' : activeHighlight,
                }}
              />
            </button>
            {showColorMenu === 'highlight' && (
              <div className="absolute top-10 left-0 z-30 w-52 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Highlight Color
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {HIGHLIGHT_COLORS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setActiveHighlight(c.hex);
                        execDocCmd('hiliteColor', c.hex);
                        setShowColorMenu(null);
                      }}
                      title={c.label}
                      className="h-7 rounded-lg border border-slate-200 text-[10px] font-bold"
                      style={{
                        backgroundColor: c.hex === 'transparent' ? '#FFFFFF' : c.hex,
                      }}
                    >
                      {c.hex === 'transparent' ? 'Off' : ''}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="text-[11px] font-bold text-slate-600">Custom:</span>
                  <input
                    type="color"
                    value={activeHighlight === 'transparent' ? '#FEF08A' : activeHighlight}
                    onChange={(e) => {
                      setActiveHighlight(e.target.value);
                      execDocCmd('hiliteColor', e.target.value);
                    }}
                    className="h-7 w-10 cursor-pointer rounded"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          {/* Alignment */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('justifyLeft')}
            title="Align Left"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <AlignLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('justifyCenter')}
            title="Align Center"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <AlignCenter className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('justifyRight')}
            title="Align Right"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <AlignRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('justifyFull')}
            title="Justify"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <AlignJustify className="h-4 w-4" />
          </button>

          {/* Bullet & Numbered Lists */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('insertUnorderedList')}
            title="Bullet List"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('insertOrderedList')}
            title="Numbered List"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
          >
            <ListOrdered className="h-4 w-4" />
          </button>

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          {/* Google Docs Separated Section Row Inserter */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowColorMenu((m) => (m === 'row' ? null : 'row'))}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F6FDE8] px-2.5 text-xs font-extrabold text-black ring-1 ring-slate-200 hover:bg-[#ADFF2F]"
            >
              <Rows3 className="h-3.5 w-3.5" />
              <span>+ Separated Row</span>
            </button>
            {showColorMenu === 'row' && (
              <div className="absolute top-10 left-0 z-30 w-56 space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Insert Separated Content Row
                </p>
                {ROW_THEMES.map((theme) => (
                  <button
                    key={theme.label}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleInsertSeparatedRow(theme)}
                    className="flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold text-[#11183C] transition hover:brightness-95"
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                      borderLeftWidth: '4px',
                      borderLeftColor: theme.accent,
                    }}
                  >
                    <span>{theme.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Row Separator Line */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleInsertDivider}
            title="Insert Horizontal Row Divider"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
          >
            <Minus className="h-3.5 w-3.5" />
            <span>Divider</span>
          </button>

          {/* Table Builder & Row/Col Controls */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowColorMenu((m) => (m === 'table' ? null : 'table'))}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 text-xs font-extrabold text-[#0B5FFF] ring-1 ring-blue-200 hover:bg-blue-100"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>+ Table</span>
            </button>
            {showColorMenu === 'table' && (
              <div className="absolute top-10 right-0 z-30 w-64 space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                <p className="text-[11px] font-extrabold uppercase text-slate-500">
                  Insert Formatted Table
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">Rows</label>
                    <input
                      type="number"
                      min={2}
                      max={15}
                      value={tableRows}
                      onChange={(e) => setTableRows(Math.max(2, Number(e.target.value) || 3))}
                      className="mt-0.5 h-8 w-full rounded-lg bg-slate-50 px-2 text-xs font-extrabold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500">Columns</label>
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={tableCols}
                      onChange={(e) => setTableCols(Math.max(1, Number(e.target.value) || 3))}
                      className="mt-0.5 h-8 w-full rounded-lg bg-slate-50 px-2 text-xs font-extrabold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500">Header Color</label>
                  <div className="mt-1 grid grid-cols-3 gap-1.5">
                    {TABLE_HEADER_COLORS.map((th) => (
                      <button
                        key={th.label}
                        type="button"
                        onClick={() => setTableHeaderTheme(th)}
                        className={`rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
                          tableHeaderTheme.label === th.label ? 'ring-2 ring-black' : ''
                        }`}
                        style={{ backgroundColor: th.bg, color: th.text }}
                      >
                        {th.label}
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={handleInsertTable}
                  className="h-8 w-full rounded-xl bg-black text-xs font-extrabold text-[#ADFF2F]"
                >
                  Insert {tableRows} &times; {tableCols} Table
                </Button>
              </div>
            )}
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAddRowToActiveTable}
            title="Add Row to Table"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-3 w-3" />
            <span>Row</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAddColumnToActiveTable}
            title="Add Column to Table"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
          >
            <Columns className="h-3 w-3" />
            <span>Col</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execDocCmd('removeFormat')}
            title="Clear Formatting"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Google Docs Centered White Paper Sheet */}
        <div
          className="px-3 py-6 sm:px-8 sm:py-8"
          onClick={() => {
            if (showColorMenu) setShowColorMenu(null);
          }}
        >
          <div className="mx-auto max-w-4xl rounded-xl border border-slate-200/90 bg-white px-6 py-8 shadow-lg sm:px-14 sm:py-12">
            {/* Document Meta Ribbon inside Top of Sheet */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                {selectedCategoryObj && (
                  <span className="rounded-full bg-slate-900 px-3 py-0.5 text-[10px] font-extrabold text-[#ADFF2F]">
                    {selectedCategoryObj.title}
                  </span>
                )}
                {selectedSubCategoryObj && (
                  <span className="rounded-full bg-[#F6FDE8] px-3 py-0.5 text-[10px] font-extrabold text-[#11183C]">
                    {selectedSubCategoryObj.title}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                Chapter #{displayOrder} • Click anywhere below to type, format, add rows &amp;
                tables
              </span>
            </div>

            {/* Editable Rich Document Body */}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onMouseUp={saveCurrentSelection}
              onKeyUp={saveCurrentSelection}
              onBlur={saveCurrentSelection}
              aria-label="Google Docs style theory document editor"
              className="min-h-[560px] w-full text-base leading-relaxed text-[#11183C] focus:outline-none [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_hr]:my-4 [&_hr]:border-slate-200 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2.5 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2.5 [&_th]:font-extrabold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
