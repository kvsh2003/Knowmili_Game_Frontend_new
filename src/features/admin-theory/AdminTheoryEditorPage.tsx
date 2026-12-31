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
  Code2,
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
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { JsonFileFormatButton } from '@/components/admin/JsonFileFormatButton';
import { env } from '@/config/env';
import { THEORY_JSON_FORMAT } from '@/features/admin-courses/adminJsonFileFormats';
import { useAuthStore } from '@/stores/auth.store';
import {
  broadcastTheoryUpdate,
  sanitizeTheoryHtml,
  type TheoryDocumentRecord,
} from './theoryDocShared';
import { parseTheoryJson } from './adminTheoryJsonImport';

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
  status?: string;
}

interface CountryOption {
  id: string;
  code: string;
  name: string;
  flagEmoji?: string;
  status?: string;
  displayOrder?: number;
}

interface CategoryPageOption {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{ id: string; title: string }>;
}

interface ExamLevelOption {
  id?: string;
  subCategoryId: string;
  levelNumber: number;
  levelTitle?: string;
}

interface AlphabetPracticeOption {
  id: string;
  title?: string;
  cardTitle?: string;
  scriptName?: string;
  categoryId?: string;
  categoryRoute?: string;
  courseId?: string;
  countryCode?: string;
  status?: string;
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

const EMPTY_THEORY_PAGE = '<p><br /></p>';
const THEORY_PAGE_BREAK = '<hr data-theory-page-break="true" />';

function splitTheoryPages(html: string) {
  const clean = String(html ?? '').trim();
  if (!clean) return [EMPTY_THEORY_PAGE];
  const parts = clean
    .split(/<hr[^>]*data-theory-page-break[^>]*>/i)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [clean];
}

function joinTheoryPages(pages: string[]) {
  const cleaned = pages.map((page) => page.trim() || EMPTY_THEORY_PAGE);
  return cleaned.join(THEORY_PAGE_BREAK);
}

export function AdminTheoryEditorPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);

  const requestedEditId = searchParams.get('id') ?? '';

  const editorRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Array<HTMLDivElement | null>>([]);
  const savedRangeRef = useRef<Range | null>(null);
  const pendingOverflowPageRef = useRef<number | null>(null);
  const pendingHydratePagesRef = useRef<string[] | null>(null);
  const reflowRetryRef = useRef(0);

  const [editingId, setEditingId] = useState<string>('');
  const [countryCode, setCountryCode] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subCategoryId, setSubCategoryId] = useState<string>('');
  const [levelNumber, setLevelNumber] = useState<number>(0);
  const [title, setTitle] = useState<string>('');
  const [summary, setSummary] = useState<string>('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [pageHtmls, setPageHtmls] = useState<string[]>([EMPTY_THEORY_PAGE]);
  const [activePageIndex, setActivePageIndex] = useState(0);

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
  const [jsonCodeOpen, setJsonCodeOpen] = useState(false);
  const [jsonCodeText, setJsonCodeText] = useState('');
  const [jsonCodeErrors, setJsonCodeErrors] = useState<string[]>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importPending, setImportPending] = useState(false);
  const [drivePath, setDrivePath] = useState('');
  const [savedDrivePath, setSavedDrivePath] = useState('');
  const [drivePathEditing, setDrivePathEditing] = useState(true);
  const [jsonSaveFileName, setJsonSaveFileName] = useState('');
  const [driveSavePending, setDriveSavePending] = useState(false);
  const hydratedIdRef = useRef<string | null>(null);
  const theoryJsonFileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: countries = [], isFetched: countriesFetched } = useQuery<CountryOption[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as CountryOption[];
    },
  });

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

  const publishedCountries = useMemo(
    () =>
      countries
        .filter((country) => String(country.status ?? 'PUBLISHED').toUpperCase() === 'PUBLISHED')
        .slice()
        .sort(
          (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
        ),
    [countries],
  );

  const publishedCategories = useMemo(
    () =>
      categories.filter(
        (category) => String(category.status ?? 'PUBLISHED').toUpperCase() === 'PUBLISHED',
      ),
    [categories],
  );

  const categoriesForCountry = useMemo(
    () =>
      publishedCategories.filter(
        (category) =>
          String(category.countryCode ?? 'JP').toUpperCase() === countryCode.toUpperCase(),
      ),
    [countryCode, publishedCategories],
  );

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

  const { data: examLevels = [], isFetched: examLevelsFetched } = useQuery<ExamLevelOption[]>({
    queryKey: ['admin-exam-levels'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as ExamLevelOption[];
    },
  });

  const { data: alphabetPractices = [] } = useQuery<AlphabetPracticeOption[]>({
    queryKey: ['admin-foundation-alphabet'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as AlphabetPracticeOption[];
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

    const courseSubIds = new Set(list.map((item) => item.id));
    for (const alphabet of alphabetPractices) {
      if (!alphabet.id || seen.has(alphabet.id)) continue;
      const status = String(alphabet.status ?? 'PUBLISHED').toUpperCase();
      if (status !== 'PUBLISHED' && alphabet.id !== subCategoryId) continue;
      const alphabetCategoryId = String(alphabet.categoryId ?? '').trim();
      const alphabetCourseId = String(alphabet.courseId ?? '').trim();
      const alphabetRoute = normalizeRoute(alphabet.categoryRoute);
      const alphabetCountry = String(alphabet.countryCode ?? '')
        .trim()
        .toUpperCase();
      const belongsToCourse =
        alphabetCategoryId === cat.id ||
        (alphabetCourseId && courseSubIds.has(alphabetCourseId)) ||
        (catRoute && alphabetRoute === catRoute) ||
        (!alphabetCategoryId &&
          !alphabetCourseId &&
          alphabetCountry &&
          alphabetCountry === String(cat.countryCode ?? countryCode).toUpperCase());
      if (!belongsToCourse) continue;
      seen.add(alphabet.id);
      list.push({
        id: alphabet.id,
        title:
          (alphabet.cardTitle ?? '').trim() ||
          (alphabet.scriptName ?? '').trim() ||
          (alphabet.title ?? '').trim() ||
          'Alphabet',
      });
    }
    return list;
  }, [alphabetPractices, categories, categoryId, categoryPages, countryCode, subCategoryId]);

  const selectedCategoryObj =
    categoriesForCountry.find((c) => c.id === categoryId) ??
    publishedCategories.find((c) => c.id === categoryId) ??
    null;
  const selectedSubCategoryObj =
    subCategoriesForCategory.find((s) => s.id === subCategoryId) ?? null;

  const levelsForSubCategory = useMemo(() => {
    if (!subCategoryId) return [];
    const seen = new Set<number>();
    const list: Array<{ levelNumber: number; levelTitle: string }> = [];
    for (const level of examLevels) {
      if (level.subCategoryId !== subCategoryId) continue;
      const nextNumber = Math.max(1, Math.round(Number(level.levelNumber) || 0));
      if (!nextNumber || seen.has(nextNumber)) continue;
      seen.add(nextNumber);
      list.push({
        levelNumber: nextNumber,
        levelTitle: (level.levelTitle ?? '').trim() || `Level ${nextNumber}`,
      });
    }
    list.sort((a, b) => a.levelNumber - b.levelNumber);
    if (list.length === 0) {
      list.push({ levelNumber: 1, levelTitle: 'Level 1' });
    }
    if (
      levelNumber > 0 &&
      !seen.has(levelNumber) &&
      !list.some((item) => item.levelNumber === levelNumber)
    ) {
      list.push({ levelNumber, levelTitle: `Level ${levelNumber}` });
      list.sort((a, b) => a.levelNumber - b.levelNumber);
    }
    return list;
  }, [examLevels, levelNumber, subCategoryId]);

  const selectedLevelObj =
    levelsForSubCategory.find((level) => level.levelNumber === levelNumber) ?? null;

  // Existing theories belonging to the selected Course Category / Sub-Category / Level
  const theoriesInCurrentSelection = useMemo(() => {
    return allTheories
      .filter((t) => {
        if (subCategoryId && t.subCategoryId !== subCategoryId) return false;
        if (!subCategoryId && categoryId && t.categoryId !== categoryId) return false;
        if (levelNumber > 0) {
          const theoryLevel = Math.max(0, Math.round(Number(t.levelNumber) || 0));
          return theoryLevel === 0 || theoryLevel === levelNumber;
        }
        return true;
      })
      .sort((a, b) => (a.displayOrder ?? 1) - (b.displayOrder ?? 1));
  }, [allTheories, categoryId, levelNumber, subCategoryId]);

  const liveEditorPages = () =>
    Array.from(
      document.querySelectorAll<HTMLDivElement>(
        '[aria-label^="Google Docs style theory document editor page"]',
      ),
    );

  const readPagesFromDom = () => {
    const pages = liveEditorPages();
    return (pages.length ? pages : pageRefs.current).map(
      (page) => page?.innerHTML || EMPTY_THEORY_PAGE,
    );
  };

  const setEditorHtml = (html: string) => {
    const pages = splitTheoryPages(html);
    pendingHydratePagesRef.current = pages;
    setPageHtmls(pages);
    setActivePageIndex(0);
    requestAnimationFrame(() => {
      const live = liveEditorPages();
      if (live.length >= pages.length && pendingHydratePagesRef.current === pages) {
        pendingHydratePagesRef.current = null;
        pages.forEach((page, index) => {
          const target = live[index] ?? pageRefs.current[index];
          if (target) target.innerHTML = page;
        });
        editorRef.current = live[0] ?? pageRefs.current[0] ?? null;
        scheduleReflowFrom(0);
      }
    });
  };

  const focusPage = (index: number) => {
    const page = pageRefs.current[index];
    if (!page) return;
    setActivePageIndex(index);
    editorRef.current = page;
    page.focus();
  };

  const addTheoryPage = (afterIndex = pageHtmls.length - 1, focusNewPage = true) => {
    const current = readPagesFromDom();
    const next = [...current];
    next.splice(afterIndex + 1, 0, EMPTY_THEORY_PAGE);
    setPageHtmls(next);
    requestAnimationFrame(() => {
      const newPage = pageRefs.current[afterIndex + 1];
      if (newPage && !newPage.innerHTML.trim()) newPage.innerHTML = EMPTY_THEORY_PAGE;
      if (focusNewPage) focusPage(afterIndex + 1);
      else scheduleReflowFrom(afterIndex);
    });
  };

  const nodeHasVisualOrStyleContent = (node: Node | null | undefined): boolean => {
    if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (
      tag === 'svg' ||
      tag === 'table' ||
      tag === 'img' ||
      tag === 'hr' ||
      tag === 'style' ||
      el.namespaceURI === 'http://www.w3.org/2000/svg'
    ) {
      return true;
    }
    if (el.hasAttribute('data-theory-row')) return true;
    return Boolean(el.querySelector?.('svg, table, img, hr, style, [data-theory-row]'));
  };

  const isAtomicReflowElement = (el: HTMLElement): boolean => {
    const tag = el.tagName.toLowerCase();
    if (
      el.namespaceURI === 'http://www.w3.org/2000/svg' ||
      tag === 'svg' ||
      tag === 'table' ||
      tag === 'ul' ||
      tag === 'ol' ||
      tag === 'pre' ||
      tag === 'blockquote' ||
      tag === 'figure' ||
      tag === 'img' ||
      tag === 'hr' ||
      tag === 'style' ||
      el.hasAttribute('data-theory-row')
    ) {
      return true;
    }
    const inlineStyle = (el.getAttribute('style') ?? '').toLowerCase();
    if (/display\s*:\s*(?:inline-)?(?:flex|grid|table|block)/.test(inlineStyle)) {
      return true;
    }
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const disp = window.getComputedStyle(el).display;
      if (
        disp === 'flex' ||
        disp === 'inline-flex' ||
        disp === 'grid' ||
        disp === 'inline-grid' ||
        disp === 'table' ||
        disp === 'inline-block'
      ) {
        return true;
      }
    }
    return false;
  };

  const pageHasVisibleContent = (page: HTMLDivElement) =>
    Boolean(
      page.textContent?.replace(/\u200b/g, '').trim() ||
      page.querySelector('svg, table, img, hr, [data-theory-row]'),
    );

  const reflowOverflowFrom = (index: number) => {
    const pages = liveEditorPages();
    const page = pages[index] ?? pageRefs.current[index];
    if (!page) return;
    if (page.clientHeight < 120) {
      if (reflowRetryRef.current < 20) {
        reflowRetryRef.current += 1;
        scheduleReflowFrom(index);
      }
      return;
    }
    reflowRetryRef.current = 0;
    while (page.childNodes.length > 1 && page.firstChild) {
      const first = page.firstChild;
      const firstText = (first.textContent || '').replace(/\u200b/g, '').trim();
      if (firstText || nodeHasVisualOrStyleContent(first)) break;
      first.remove();
    }
    const nextExisting = pages[index + 1] ?? pageRefs.current[index + 1];
    if (nextExisting && !pageHasVisibleContent(page) && pageHasVisibleContent(nextExisting)) {
      while (nextExisting.firstChild && page.scrollHeight <= page.clientHeight + 2) {
        page.appendChild(nextExisting.firstChild);
        if (page.scrollHeight > page.clientHeight + 2 && page.lastChild) {
          nextExisting.insertBefore(page.lastChild, nextExisting.firstChild);
          break;
        }
      }
    }
    if (page.scrollHeight <= page.clientHeight + 2) {
      if (nextExisting && nextExisting.scrollHeight > nextExisting.clientHeight + 2) {
        reflowOverflowFrom(index + 1);
      }
      return;
    }
    const next = pages[index + 1] ?? pageRefs.current[index + 1];
    if (!next) {
      pendingOverflowPageRef.current = index;
      addTheoryPage(index, false);
      return;
    }
    const contentScore = (node: HTMLElement) =>
      (node.textContent || '').replace(/\u200b/g, '').replace(/\s+/g, '').length +
      node.querySelectorAll('svg, img, table').length * 16;
    const pageSnapshot = page.innerHTML;
    const nextSnapshot = next.innerHTML;
    const beforeScore = contentScore(page) + contentScore(next);
    let guard = 0;
    while (page.scrollHeight > page.clientHeight + 2 && page.childNodes.length > 0 && guard < 400) {
      guard += 1;
      // Find last movable child (never move <style> tags off their page)
      let last: ChildNode | null = page.lastChild;
      while (
        last &&
        last.nodeType === Node.ELEMENT_NODE &&
        (last as Element).tagName.toLowerCase() === 'style'
      ) {
        last = last.previousSibling;
      }
      if (!last) break;

      const movableChildrenCount = Array.from(page.childNodes).filter(
        (n) =>
          !(n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName.toLowerCase() === 'style'),
      ).length;

      const lastEl = last.nodeType === Node.ELEMENT_NODE ? (last as HTMLElement) : null;
      if (movableChildrenCount <= 1 && lastEl) {
        if (isAtomicReflowElement(lastEl) || lastEl.childNodes.length === 0) {
          // Single atomic block (e.g. tall SVG Kanji grid or table) on this page — keep intact
          break;
        }
        const inner = lastEl.lastChild;
        if (!inner) break;
        // Preserve wrapper class/style shell on next page when splitting a vertical wrapper
        const firstNext = next.firstElementChild as HTMLElement | null;
        let targetShell: HTMLElement = next;
        if (
          firstNext &&
          firstNext.tagName === lastEl.tagName &&
          firstNext.className === lastEl.className &&
          firstNext.getAttribute('data-reflow-shell') === 'true'
        ) {
          targetShell = firstNext;
        } else if (lastEl.className || lastEl.getAttribute('style')) {
          const shell = lastEl.cloneNode(false) as HTMLElement;
          shell.setAttribute('data-reflow-shell', 'true');
          next.insertBefore(shell, next.firstChild);
          targetShell = shell;
        }
        targetShell.insertBefore(inner, targetShell.firstChild);
        if (!lastEl.childNodes.length) lastEl.remove();
      } else {
        next.insertBefore(last, next.firstChild);
      }

      if (page.scrollHeight <= page.clientHeight + 2) break;
      if (contentScore(page) + contentScore(next) + 8 < beforeScore) {
        page.innerHTML = pageSnapshot;
        next.innerHTML = nextSnapshot;
        break;
      }
    }
    while (
      !pageHasVisibleContent(page) &&
      next.firstChild &&
      page.scrollHeight <= page.clientHeight + 2
    ) {
      page.appendChild(next.firstChild);
      if (page.scrollHeight > page.clientHeight + 2 && page.lastChild) {
        next.insertBefore(page.lastChild, next.firstChild);
        break;
      }
    }
    if (next.scrollHeight > next.clientHeight + 2) reflowOverflowFrom(index + 1);
  };

  const settleEmptyPages = () => {
    const pages = liveEditorPages();
    for (let index = 0; index < pages.length - 1; index += 1) {
      const page = pages[index];
      const next = pages[index + 1];
      if (!page || !next) continue;
      if (pageHasVisibleContent(page) || !pageHasVisibleContent(next)) continue;
      while (
        page.firstChild &&
        !(page.firstChild.textContent || '').replace(/\u200b/g, '').trim() &&
        !nodeHasVisualOrStyleContent(page.firstChild)
      ) {
        page.firstChild.remove();
      }
      while (next.firstChild) {
        page.appendChild(next.firstChild);
        if (
          page.scrollHeight > page.clientHeight + 2 &&
          page.childNodes.length > 1 &&
          page.lastChild
        ) {
          next.insertBefore(page.lastChild, next.firstChild);
          break;
        }
      }
    }
  };

  const scheduleReflowFrom = (index: number) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        reflowOverflowFrom(index);
        settleEmptyPages();
      });
    });
  };

  const loadTheoryIntoEditor = (doc: TheoryDocumentRecord) => {
    setEditingId(doc.id);
    const matchedCategory = publishedCategories.find((c) => c.id === doc.categoryId);
    setCountryCode(String(doc.countryCode || matchedCategory?.countryCode || '').toUpperCase());
    setCategoryId(doc.categoryId ?? '');
    setSubCategoryId(doc.subCategoryId ?? '');
    setLevelNumber(Math.max(0, Math.round(Number(doc.levelNumber) || 0)));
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
      setCountryCode('');
      setCategoryId('');
      setSubCategoryId('');
      setLevelNumber(0);
    }
    setTitle('');
    setSummary('');
    setDisplayOrder(theoriesInCurrentSelection.length + 1);
    setStatus('PUBLISHED');
    setEditorHtml('<p style="font-size: 16px; color: #11183c;"><br /></p>');
    setSearchParams({}, { replace: true });
    hydratedIdRef.current = '__cleared__';
    setJsonCodeOpen(false);
    setJsonCodeText('');
    setJsonCodeErrors([]);
    setImportFileName('');
    setJsonSaveFileName('');
    setFeedback(null);
  };

  // Initial hydration (either editing ?id=... or selecting first Course Category & Sub-Category)
  useEffect(() => {
    if (
      !countriesFetched ||
      !catsFetched ||
      !pagesFetched ||
      !theoriesFetched ||
      !examLevelsFetched
    )
      return;

    if (requestedEditId && hydratedIdRef.current !== requestedEditId) {
      const target = allTheories.find((t) => t.id === requestedEditId);
      if (target) {
        loadTheoryIntoEditor(target);
        hydratedIdRef.current = requestedEditId;
        return;
      }
    }

    if (!requestedEditId && hydratedIdRef.current === '__cleared__') {
      return;
    }

    if (!hydratedIdRef.current) {
      setTitle('');
      setSummary('');
      setEditorHtml(EMPTY_THEORY_PAGE);
      hydratedIdRef.current = '__init__';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    allTheories,
    catsFetched,
    countriesFetched,
    examLevelsFetched,
    pagesFetched,
    publishedCategories,
    requestedEditId,
    theoriesFetched,
  ]);

  useEffect(() => {
    if (!subCategoryId) {
      if (levelNumber !== 0) setLevelNumber(0);
      return;
    }
    if (levelsForSubCategory.some((level) => level.levelNumber === levelNumber)) return;
    setLevelNumber(levelsForSubCategory[0]?.levelNumber ?? 0);
  }, [levelNumber, levelsForSubCategory, subCategoryId]);

  useEffect(() => {
    pageRefs.current.length = pageHtmls.length;
    const pendingPages = pendingHydratePagesRef.current;
    if (pendingPages) {
      const live = liveEditorPages();
      if (live.length >= pendingPages.length) {
        pendingHydratePagesRef.current = null;
        pendingPages.forEach((html, idx) => {
          const target = live[idx] ?? pageRefs.current[idx];
          if (target) target.innerHTML = html;
        });
        editorRef.current = live[0] ?? pageRefs.current[0] ?? null;
        scheduleReflowFrom(0);
      }
    } else if (pageRefs.current[0] && !pageRefs.current[0].innerHTML.trim()) {
      pageRefs.current[0].innerHTML = pageHtmls[0] || EMPTY_THEORY_PAGE;
    }
    editorRef.current = pageRefs.current[activePageIndex] ?? pageRefs.current[0] ?? null;
    const overflowFrom = pendingOverflowPageRef.current;
    if (overflowFrom != null) {
      pendingOverflowPageRef.current = null;
      scheduleReflowFrom(overflowFrom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageHtmls, activePageIndex]);

  useEffect(() => {
    const onResize = () => scheduleReflowFrom(0);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Selection saving & restoring helpers for Google Docs toolbar controls
  const saveCurrentSelection = () => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const page = pageRefs.current.find((item) => item?.contains(range.commonAncestorContainer));
    if (page) {
      editorRef.current = page;
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    if (typeof window === 'undefined') return;
    const saved = savedRangeRef.current;
    const page =
      pageRefs.current.find((item) => item?.contains(saved?.commonAncestorContainer ?? null)) ??
      editorRef.current;
    if (!page) return;
    editorRef.current = page;
    page.focus();
    if (saved) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(saved);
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
    scheduleReflowFrom(activePageIndex);
    setShowColorMenu(null);
  };

  const handleInsertDivider = () => {
    insertHtmlAtCursor(
      '<hr style="border: none; border-top: 2px solid #e2e8f0; margin: 18px 0;" /><p><br /></p>',
    );
    scheduleReflowFrom(activePageIndex);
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
    scheduleReflowFrom(activePageIndex);
    setShowColorMenu(null);
  };

  const findActiveTableElement = (): HTMLTableElement | null => {
    if (!editorRef.current) return null;
    const sel = window.getSelection();
    let node: Node | null =
      (sel && sel.anchorNode) || savedRangeRef.current?.commonAncestorContainer || null;
    while (node) {
      if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName === 'TABLE') {
        return node as HTMLTableElement;
      }
      if (pageRefs.current.includes(node as HTMLDivElement)) break;
      node = node.parentNode;
    }
    // Fallback to last table in document
    const tables = pageRefs.current.flatMap((page) =>
      page ? Array.from(page.querySelectorAll('table')) : [],
    );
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
      if (!countryCode) {
        throw new Error('Please select a Country first.');
      }
      if (!categoryId) {
        throw new Error('Please select a Course Category first.');
      }
      if (!subCategoryId) {
        throw new Error('Please select a Sub-Category first.');
      }
      if (!levelNumber) {
        throw new Error('Please select a Level first.');
      }
      if (!title.trim()) {
        throw new Error('Please enter a Theory Title.');
      }
      const rawHtml = joinTheoryPages(readPagesFromDom());
      const cleanHtml = sanitizeTheoryHtml(rawHtml);
      const text = pageRefs.current
        .map((page) => page?.textContent ?? '')
        .join('')
        .trim();
      const hasVisualElements =
        /<(?:svg|table|img)\b/i.test(cleanHtml) ||
        pageRefs.current.some((page) => Boolean(page?.querySelector('svg, table, img')));
      if (!cleanHtml || (!text && !hasVisualElements)) {
        throw new Error('Please write your theory content on the document page before saving.');
      }

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          title: title.trim(),
          summary: summary.trim(),
          countryCode,
          categoryId,
          categoryTitle: selectedCategoryObj?.title ?? '',
          subCategoryId,
          subCategoryTitle: selectedSubCategoryObj?.title ?? '',
          levelNumber,
          levelTitle: selectedLevelObj?.levelTitle ?? `Level ${levelNumber}`,
          category: selectedSubCategoryObj?.title || selectedCategoryObj?.title || 'THEORY',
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
      startFreshTheory(true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-theory'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-theory-options'] }),
        queryClient.invalidateQueries({ queryKey: ['public-theory-library'] }),
      ]);
      broadcastTheoryUpdate();
      setFeedback({
        type: 'success',
        text: `Saved "${saved.title}" to All Theory under ${saved.subCategoryTitle || saved.categoryTitle || 'Theory Library'}${saved.levelNumber ? ` · Level ${saved.levelNumber}` : ''}.`,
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

  useEffect(() => {
    void fetch(`${env.VITE_API_BASE_URL}/admin/exam-json-drive`)
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { drivePath?: string };
        const nextPath = String(data.drivePath ?? '').trim();
        setSavedDrivePath(nextPath);
        setDrivePath(nextPath);
        setDrivePathEditing(!nextPath);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!jsonCodeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setJsonCodeOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [jsonCodeOpen]);

  const formatJsonForView = (text: string) => {
    try {
      return JSON.stringify(JSON.parse(text) as unknown, null, 2);
    } catch {
      return text;
    }
  };

  const persistDrivePath = async (nextPath: string) => {
    const trimmed = nextPath.trim();
    if (trimmed.length < 3) {
      setFeedback({ type: 'error', text: 'Please enter a Google Drive path.' });
      return false;
    }
    setDriveSavePending(true);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-json-drive`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ drivePath: trimmed }),
      });
      if (!res.ok) {
        const message = await res.text().catch(() => '');
        throw new Error(message || 'Could not save the Google Drive path.');
      }
      const data = (await res.json()) as { drivePath?: string };
      const stored = String(data.drivePath ?? trimmed).trim();
      setSavedDrivePath(stored);
      setDrivePath(stored);
      setDrivePathEditing(false);
      return true;
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not save the Google Drive path.',
      });
      return false;
    } finally {
      setDriveSavePending(false);
    }
  };

  const saveImportedJsonToDrive = async (text: string, sourceLabel: string) => {
    const nextPath = (drivePathEditing ? drivePath : savedDrivePath || drivePath).trim();
    const fileName =
      jsonSaveFileName.trim() ||
      (sourceLabel.toLowerCase().endsWith('.json')
        ? sourceLabel
        : `${sourceLabel || 'theory'}.json`);
    if (!nextPath) {
      return ' Add a Google Drive path to save this JSON file.';
    }
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(fileName);
    try {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-json-drive/save-file`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          drivePath: nextPath,
          fileName,
          jsonText: text,
        }),
      });
      if (!res.ok) {
        const message = await res.text().catch(() => '');
        throw new Error(message || 'Could not save the JSON file to Google Drive.');
      }
      const data = (await res.json()) as { fileName?: string; drivePath?: string };
      if (data.drivePath) {
        setSavedDrivePath(data.drivePath);
        setDrivePath(data.drivePath);
        setDrivePathEditing(false);
      }
      return ` JSON saved as ${data.fileName ?? fileName}.`;
    } catch (error) {
      setFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Theory was imported, but the JSON file could not be saved to Google Drive.',
      });
      return ' JSON file was not saved to Google Drive.';
    }
  };

  const applyImportedTheoryJson = async (text: string, sourceLabel: string) => {
    if (!countryCode) {
      setFeedback({ type: 'error', text: 'Please select a Country first.' });
      return false;
    }
    if (!categoryId) {
      setFeedback({ type: 'error', text: 'Please select a Course Category first.' });
      return false;
    }
    if (!subCategoryId) {
      setFeedback({ type: 'error', text: 'Please select a Sub-Category first.' });
      return false;
    }
    if (!levelNumber) {
      setFeedback({ type: 'error', text: 'Please select a Level first.' });
      return false;
    }
    setImportFileName(sourceLabel);
    setJsonCodeErrors([]);
    setImportPending(true);
    try {
      const parsed = parseTheoryJson(text);
      if (!parsed.theory || parsed.errors.length > 0) {
        setJsonCodeErrors(parsed.errors);
        setFeedback({
          type: 'error',
          text: parsed.errors[0] || 'JSON import failed. Fix the JSON and try again.',
        });
        return false;
      }

      const imported = parsed.theory;
      const cleanHtml = sanitizeTheoryHtml(imported.documentHtml);
      if (!cleanHtml) {
        setJsonCodeErrors(['Theory content could not be read from that JSON.']);
        setFeedback({ type: 'error', text: 'Theory content could not be read from that JSON.' });
        return false;
      }

      setTitle(imported.title);
      setSummary(imported.summary);
      if (imported.displayOrder) setDisplayOrder(imported.displayOrder);
      if (imported.status) setStatus(imported.status);
      const importedLevel =
        imported.levelNumber &&
        levelsForSubCategory.some((level) => level.levelNumber === imported.levelNumber)
          ? imported.levelNumber
          : levelNumber;
      if (importedLevel) setLevelNumber(importedLevel);
      setEditorHtml(cleanHtml);

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          title: imported.title,
          summary: imported.summary,
          countryCode,
          categoryId,
          categoryTitle: selectedCategoryObj?.title ?? '',
          subCategoryId,
          subCategoryTitle: selectedSubCategoryObj?.title ?? '',
          levelNumber: importedLevel,
          levelTitle:
            levelsForSubCategory.find((level) => level.levelNumber === importedLevel)?.levelTitle ??
            `Level ${importedLevel}`,
          category: selectedSubCategoryObj?.title || selectedCategoryObj?.title || 'THEORY',
          documentHtml: cleanHtml,
          displayOrder: imported.displayOrder ?? displayOrder,
          status: imported.status ?? 'PUBLISHED',
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || 'Failed to save the imported theory document');
      }
      const saved = (await res.json()) as TheoryDocumentRecord;
      setEditingId(saved.id);
      setSearchParams({ id: saved.id }, { replace: true });
      hydratedIdRef.current = saved.id;
      const listRes = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, { cache: 'no-store' });
      const savedFromDb = listRes.ok
        ? ((await listRes.json()) as TheoryDocumentRecord[]).find((item) => item.id === saved.id)
        : null;
      if (savedFromDb) loadTheoryIntoEditor(savedFromDb);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-theory'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-theory-options'] }),
        queryClient.invalidateQueries({ queryKey: ['public-theory-library'] }),
      ]);
      broadcastTheoryUpdate();
      const driveNotice = await saveImportedJsonToDrive(text, sourceLabel);
      setFeedback({
        type: 'success',
        text: `Imported "${saved.title}" from ${sourceLabel}.${driveNotice}`,
      });
      return true;
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not import that JSON.',
      });
      return false;
    } finally {
      setImportPending(false);
    }
  };

  const handleImportTheoryFile = async (file: File | undefined) => {
    if (!file) return;
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(file.name);
    const text = await file.text();
    setImportFileName(file.name);
    setJsonCodeText(formatJsonForView(text));
    setJsonCodeErrors([]);
    setJsonCodeOpen(true);
    setFeedback({
      type: 'success',
      text:
        !countryCode || !categoryId || !subCategoryId || !levelNumber
          ? 'JSON file loaded. Select Country, Course Category, Sub-Category, and Level, then Save and Run.'
          : 'JSON file loaded. Review it, then Save and Run to create one theory document.',
    });
  };

  const openJsonCodeModal = () => {
    if (!countryCode) {
      setFeedback({ type: 'error', text: 'Please select a Country first.' });
      return;
    }
    if (!categoryId) {
      setFeedback({ type: 'error', text: 'Please select a Course Category first.' });
      return;
    }
    if (!subCategoryId) {
      setFeedback({ type: 'error', text: 'Please select a Sub-Category first.' });
      return;
    }
    if (!levelNumber) {
      setFeedback({ type: 'error', text: 'Please select a Level first.' });
      return;
    }
    setJsonCodeErrors([]);
    setJsonCodeOpen(true);
  };

  const handleRunJsonCode = async () => {
    const ok = await applyImportedTheoryJson(
      jsonCodeText,
      importFileName && importFileName !== 'JSON code' ? importFileName : 'JSON code',
    );
    if (ok) setJsonCodeOpen(false);
  };

  const userTheoryPageUrl = authUser ? `/${authUser.id}/dashboard/theory` : '/theory';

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
            Select Country, then Course Category, Sub-Category, and Level, then design the theory on
            A4 pages, upload a JSON file, or paste JSON code to create the full theory document.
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
            <FilePlus2 className="mr-1.5 h-4 w-4" />+ New Theory in Sub-Category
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
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              1. Country *
            </label>
            <select
              value={countryCode}
              onChange={(e) => {
                setCountryCode(e.target.value);
                setCategoryId('');
                setSubCategoryId('');
                setLevelNumber(0);
              }}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
            >
              <option value="">-- Select Country --</option>
              {publishedCountries.map((country) => (
                <option key={country.id} value={country.code}>
                  {country.flagEmoji ? `${country.flagEmoji} ` : ''}
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </div>

          {countryCode && (
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
                2. Course Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  const nextCatId = e.target.value;
                  setCategoryId(nextCatId);
                  const cat = categoriesForCountry.find((c) => c.id === nextCatId);
                  const catRoute = normalizeRoute(cat?.ctaLink);
                  const page = categoryPages.find(
                    (p) =>
                      p.categoryId === nextCatId ||
                      (catRoute && normalizeRoute(p.targetRoute) === catRoute),
                  );
                  setSubCategoryId(page?.subCategories?.[0]?.id ?? '');
                  setLevelNumber(0);
                }}
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
              >
                <option value="">-- Select Course Category --</option>
                {categoriesForCountry.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title}
                  </option>
                ))}
              </select>
              {categoriesForCountry.length === 0 && (
                <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                  No courses in this country yet.
                </p>
              )}
            </div>
          )}

          {categoryId && (
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
                3. Sub-Category
              </label>
              <select
                value={subCategoryId}
                onChange={(e) => {
                  setSubCategoryId(e.target.value);
                  setLevelNumber(0);
                }}
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
              >
                <option value="">
                  {`-- Entire "${selectedCategoryObj?.title ?? 'Category'}" --`}
                </option>
                {subCategoriesForCategory.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {subCategoryId && (
            <div className="md:col-span-3">
              <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
                4. Level
              </label>
              <select
                value={levelNumber || ''}
                onChange={(e) => setLevelNumber(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
              >
                <option value="">-- Select Level --</option>
                {levelsForSubCategory.map((level) => (
                  <option key={level.levelNumber} value={level.levelNumber}>
                    {level.levelTitle || `Level ${level.levelNumber}`}
                  </option>
                ))}
              </select>
            </div>
          )}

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
              placeholder="Enter the theory document title"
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
              placeholder="Optional short summary"
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                Import Theory from JSON
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Upload a complete JSON file or paste JSON code to create the full theory document.
                You can still write the theory on the A4 pages below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openJsonCodeModal}
                disabled={
                  !countryCode || !categoryId || !subCategoryId || !levelNumber || importPending
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Code2 className="h-3.5 w-3.5" />
                JSON code
              </button>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Google Drive path</span>
              <div className="mt-1 flex gap-2">
                <input
                  type="text"
                  value={drivePath}
                  disabled={!drivePathEditing || driveSavePending}
                  onChange={(event) => setDrivePath(event.target.value)}
                  placeholder="Paste Google Drive folder path or folder link"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-black disabled:bg-slate-100"
                />
                {drivePathEditing ? (
                  <button
                    type="button"
                    onClick={() => void persistDrivePath(drivePath)}
                    disabled={driveSavePending || drivePath.trim().length < 3}
                    className="shrink-0 rounded-xl bg-black px-3 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Save path
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDrivePathEditing(true)}
                    className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Change
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] font-semibold text-slate-500">
                {savedDrivePath
                  ? 'This Drive path is saved. You do not need to enter it again unless you want to change it.'
                  : 'Enter the Drive path once. It will be remembered for later JSON uploads.'}
              </p>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">JSON file name</span>
              <input
                type="text"
                value={jsonSaveFileName}
                onChange={(event) => setJsonSaveFileName(event.target.value)}
                placeholder="theory-chapter.json"
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-black"
              />
              <p className="mt-1 text-[11px] font-semibold text-slate-500">
                The uploaded JSON is saved to the Drive path with this file name.
              </p>
            </label>
          </div>

          <div className="block">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">JSON file</span>
              <JsonFileFormatButton
                title="Theory JSON file format"
                hint="Copy this format, fill in the theory pages, then upload the JSON file."
                formatJson={THEORY_JSON_FORMAT}
              />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
              <input
                ref={theoryJsonFileInputRef}
                type="file"
                accept=".json,application/json,text/json,text/plain"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  void handleImportTheoryFile(file);
                }}
              />
              <button
                type="button"
                disabled={importPending}
                onClick={() => theoryJsonFileInputRef.current?.click()}
                className="rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Choose File
              </button>
              <span className="text-xs font-semibold text-slate-600">
                {importFileName && importFileName !== 'JSON code'
                  ? importFileName
                  : jsonSaveFileName.trim() || 'No file chosen'}
              </span>
            </div>
            {(!countryCode || !categoryId || !subCategoryId || !levelNumber) && (
              <p className="mt-1 text-[11px] font-semibold text-slate-500">
                Choose File works now. Select Country, Course Category, Sub-Category, and Level
                before the theory is saved.
              </p>
            )}
          </div>

          <p className="text-[11px] font-semibold text-slate-500">
            JSON can include title, summary, documentHtml, pages, or blocks.{' '}
            {importFileName
              ? `Last file: ${importFileName}.`
              : 'After a file upload, open JSON code to view the uploaded JSON.'}
            {importPending ? ' Importing…' : ''}
          </p>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
            <Upload className="h-3.5 w-3.5" />
            Save and Run creates one theory document for the selected country, course, and level.
          </div>
        </div>

        {/* Existing Theories Strip for Quick Theory-by-Theory Switching */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold uppercase text-slate-400">
              Theories in{' '}
              {selectedLevelObj
                ? `${selectedSubCategoryObj?.title || selectedCategoryObj?.title || 'Course'} · Level ${selectedLevelObj.levelNumber}`
                : selectedSubCategoryObj?.title || selectedCategoryObj?.title || 'Course'}{' '}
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
                  backgroundColor: activeHighlight === 'transparent' ? '#FFFFFF' : activeHighlight,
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

          <div className="mx-0.5 h-5 w-px bg-slate-200" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => addTheoryPage(activePageIndex)}
            title="Add A4 page"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Add page</span>
          </button>
          <span className="px-1 text-[11px] font-bold text-slate-500">
            {pageHtmls.length} A4 page{pageHtmls.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Google Docs A4 pages stacked downward */}
        <div
          className="space-y-6 px-3 py-6 sm:px-8 sm:py-8"
          onClick={() => {
            if (showColorMenu) setShowColorMenu(null);
          }}
        >
          <div className="mx-auto mb-3 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-2">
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
            <span className="text-[11px] font-bold text-slate-400">Chapter #{displayOrder}</span>
          </div>
          {pageHtmls.map((_, index) => (
            <div
              key={`theory-page-${index}`}
              className="mx-auto flex w-full max-w-[210mm] aspect-[210/297] flex-col overflow-hidden bg-white shadow-lg"
              style={{ width: 'min(210mm, 100%)' }}
            >
              <div
                ref={(node) => {
                  pageRefs.current[index] = node;
                  if (index === activePageIndex) editorRef.current = node;
                }}
                contentEditable
                suppressContentEditableWarning
                onFocus={() => {
                  setActivePageIndex(index);
                  editorRef.current = pageRefs.current[index] ?? null;
                }}
                onInput={() => scheduleReflowFrom(index)}
                onMouseUp={saveCurrentSelection}
                onKeyUp={saveCurrentSelection}
                onBlur={saveCurrentSelection}
                aria-label={`Google Docs style theory document editor page ${index + 1}`}
                className="theory-docs-scope min-h-0 flex-1 overflow-y-auto px-[12mm] py-[10mm] text-base leading-relaxed text-[#11183C] focus:outline-none [&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-slate-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-2xl [&_h1]:font-extrabold [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-extrabold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-bold [&_hr]:my-4 [&_hr]:border-slate-200 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-2 [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:p-2.5 [&_th]:border [&_th]:border-slate-300 [&_th]:p-2.5 [&_th]:font-extrabold [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6"
              />
              <div className="flex items-center justify-between px-[12mm] pb-3 text-[11px] font-bold text-slate-400">
                <span>A4</span>
                <span>Page {index + 1}</span>
              </div>
            </div>
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => addTheoryPage(pageHtmls.length - 1)}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-slate-700 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add A4 page
            </button>
          </div>
        </div>
      </div>

      {jsonCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="theory-json-code-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="theory-json-code-title" className="text-sm font-extrabold text-slate-900">
                  JSON code
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {importFileName && importFileName !== 'JSON code'
                    ? `Uploaded file: ${importFileName}. Review the JSON code here, edit it if needed, then Save and Run.`
                    : 'Paste the full theory JSON, then Save and Run. The theory document is created automatically for the selected country and course.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJsonCodeOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Close JSON code"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              value={jsonCodeText}
              onChange={(event) => setJsonCodeText(event.target.value)}
              onPaste={(event) => {
                const pasted = event.clipboardData.getData('text');
                if (!pasted) return;
                event.preventDefault();
                const field = event.currentTarget;
                const start = field.selectionStart ?? jsonCodeText.length;
                const end = field.selectionEnd ?? jsonCodeText.length;
                setJsonCodeText(
                  `${jsonCodeText.slice(0, start)}${pasted}${jsonCodeText.slice(end)}`,
                );
              }}
              placeholder='Paste JSON here, for example { "title": "...", "documentHtml": "<p>...</p>" }'
              spellCheck={false}
              className="mt-4 min-h-[320px] max-h-[50vh] w-full flex-1 resize-y overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs text-slate-800 outline-none focus:border-black"
            />
            <p className="mt-2 text-[11px] font-semibold text-slate-500">
              {jsonCodeText.trim()
                ? `Loaded ${jsonCodeText.length.toLocaleString()} characters. You can review this JSON code, then Save and Run.`
                : 'Paste the complete JSON, or upload a JSON file to view its code here.'}
            </p>

            {jsonCodeErrors.length > 0 && (
              <ul className="mt-3 space-y-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700">
                {jsonCodeErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setJsonCodeOpen(false)}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRunJsonCode()}
                disabled={importPending || !jsonCodeText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {importPending ? 'Running…' : 'Save and Run'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
