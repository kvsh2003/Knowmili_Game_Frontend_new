import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Code2,
  Columns,
  Copy,
  Download,
  FolderPlus,
  Layers,
  Palette,
  Plus,
  Rows3,
  Save,
  Search,
  Table2,
  Trash2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { JsonFileFormatButton } from '@/components/admin/JsonFileFormatButton';
import { env } from '@/config/env';
import { VOCABULARY_JSON_FORMAT } from '@/features/admin-courses/adminJsonFileFormats';
import {
  QUICK_TOPIC_PRESETS,
  WORD_TYPE_OPTIONS,
  broadcastVocabularyUpdate,
  buildSampleJapaneseVocabTopics,
  countWordsInBank,
  countWordsInTable,
  countWordsInTopic,
  createDefaultColumns,
  createEmptyGridRow,
  getWordTypeBadgeStyle,
  speakVocabularyText,
  type VocabularyBankRecord,
  type VocabularyColumnDef,
  type VocabularySubTopicTable,
  type VocabularyTopicGroup,
} from './vocabularyBankShared';
import {
  SAMPLE_VOCABULARY_JSON,
  countWordsInImportedBank,
  downloadSampleVocabularyJson,
  parseVocabularyJson,
} from './adminVocabularyJsonImport';

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
  accentColor?: string;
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

const COUNTRY_TTS_DEFAULTS: Record<string, string> = {
  JP: 'ja-JP',
  KR: 'ko-KR',
  DE: 'de-DE',
  AU: 'en-AU',
  UK: 'en-GB',
  CA: 'en-CA',
};

const COLOR_PRESETS = ['#0B5FFF', '#58CC02', '#F59E0B', '#EA596F', '#7C3AED', '#000000'] as const;

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

export function AdminVocabularyBankPage() {
  const queryClient = useQueryClient();

  const [countryCode, setCountryCode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [bankId, setBankId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ttsLocale, setTtsLocale] = useState('ja-JP');
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [topics, setTopics] = useState<VocabularyTopicGroup[]>([]);

  // Active topic tab + new topic/sub-topic draft inputs
  const [activeTopicId, setActiveTopicId] = useState('');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDefaultType, setNewTopicDefaultType] = useState('Noun');
  const [newSubTopicTitle, setNewSubTopicTitle] = useState('');
  const [newColumnLabelByTable, setNewColumnLabelByTable] = useState<Record<string, string>>({});
  const [searchFilter, setSearchFilter] = useState('');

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
  const initializedRef = useRef(false);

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

  const { data: savedBanks = [], isFetched: banksFetched } = useQuery<VocabularyBankRecord[]>({
    queryKey: ['admin-vocabulary-banks'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/vocabulary-banks`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as VocabularyBankRecord[];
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

  const getSubCategoriesForCategory = useMemo(() => {
    return (catId: string): Array<{ id: string; title: string }> => {
      const cat = categories.find((c) => c.id === catId);
      if (!cat) return [];
      const catRoute = normalizeRoute(cat.ctaLink);
      const list: Array<{ id: string; title: string }> = [];
      const seen = new Set<string>();
      for (const page of categoryPages) {
        const matches =
          page.categoryId === cat.id ||
          (catRoute && normalizeRoute(page.targetRoute) === catRoute);
        if (!matches) continue;
        for (const sub of page.subCategories ?? []) {
          if (!sub.id || seen.has(sub.id)) continue;
          seen.add(sub.id);
          list.push({ id: sub.id, title: sub.title });
        }
      }
      return list;
    };
  }, [categories, categoryPages]);

  const hydrateScope = (
    nextCatId: string,
    nextSubId: string,
    banksList: VocabularyBankRecord[],
  ) => {
    setCategoryId(nextCatId);
    setSubCategoryId(nextSubId);
    setFeedback(null);

    const cat = categories.find((c) => c.id === nextCatId);
    if (cat?.countryCode) {
      setCountryCode(String(cat.countryCode).toUpperCase());
    }
    const subs = getSubCategoriesForCategory(nextCatId);
    const sub = subs.find((s) => s.id === nextSubId);
    const matchedBank = banksList.find(
      (b) => b.categoryId === nextCatId && (b.subCategoryId ?? '') === nextSubId,
    );

    if (matchedBank) {
      const loadedTopics = matchedBank.topics ?? [];
      setBankId(matchedBank.id);
      setTitle(matchedBank.title);
      setDescription(matchedBank.description ?? '');
      setTtsLocale(matchedBank.ttsLocale || 'ja-JP');
      setStatus(matchedBank.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
      setTopics(loadedTopics);
      setActiveTopicId(loadedTopics[0]?.id ?? '');
    } else {
      const defaultLocale =
        COUNTRY_TTS_DEFAULTS[(cat?.countryCode ?? 'JP').toUpperCase()] ?? 'ja-JP';
      const autoTitle = sub
        ? `${sub.title} — Vocabulary Master Bank`
        : cat
          ? `${cat.title} — Foundation Vocabulary Bank`
          : 'Vocabulary Bank';
      const initialCols = createDefaultColumns('Noun');
      const starterTopic: VocabularyTopicGroup = {
        id: `topic-${Date.now()}`,
        title: 'Nouns (名詞)',
        description: 'Group nouns into dedicated sub-topic tables (e.g. People, Places, Objects).',
        defaultWordType: 'Noun',
        accentColor: '#0B5FFF',
        tables: [
          {
            id: `tbl-${Date.now()}`,
            subTopicTitle: 'People & Everyday Words',
            subtitle: 'Add unlimited rows and custom columns below',
            columns: initialCols,
            rows: [
              createEmptyGridRow(initialCols, 'Noun'),
              createEmptyGridRow(initialCols, 'Noun'),
              createEmptyGridRow(initialCols, 'Noun'),
            ],
          },
        ],
      };
      setBankId('');
      setTitle(autoTitle);
      setDescription(
        'Organized by Parts of Speech (Nouns, Verbs, Adjectives) and nested Sub-Topic Tables with native audio.',
      );
      setTtsLocale(defaultLocale);
      setStatus('PUBLISHED');
      setTopics([starterTopic]);
      setActiveTopicId(starterTopic.id);
    }
  };

  useEffect(() => {
    if (!countriesFetched || !catsFetched || !pagesFetched || !banksFetched || initializedRef.current) {
      return;
    }

    const firstSaved = savedBanks[0];
    if (firstSaved && categories.some((c) => c.id === firstSaved.categoryId)) {
      hydrateScope(firstSaved.categoryId, firstSaved.subCategoryId ?? '', savedBanks);
      initializedRef.current = true;
      return;
    }

    initializedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    banksFetched,
    categories,
    catsFetched,
    countriesFetched,
    getSubCategoriesForCategory,
    pagesFetched,
    savedBanks,
  ]);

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

  const selectedCategoryObj =
    categoriesForCountry.find((c) => c.id === categoryId) ??
    publishedCategories.find((c) => c.id === categoryId) ??
    null;
  const subCategoriesForSelected = useMemo(
    () => (categoryId ? getSubCategoriesForCategory(categoryId) : []),
    [categoryId, getSubCategoriesForCategory],
  );
  const selectedSubCategoryObj =
    subCategoriesForSelected.find((s) => s.id === subCategoryId) ?? null;

  const activeTopic = useMemo(
    () => topics.find((t) => t.id === activeTopicId) ?? topics[0] ?? null,
    [activeTopicId, topics],
  );

  // --- Topic Management ---
  const addTopicGroup = (
    topicTitle: string,
    defaultWordType = 'Noun',
    accentColor = '#0B5FFF',
    firstSubTopicTitle = 'Core Vocabulary Set',
  ) => {
    const clean = topicTitle.trim();
    if (!clean) return;
    const cols = createDefaultColumns(defaultWordType);
    const created: VocabularyTopicGroup = {
      id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: clean,
      defaultWordType,
      accentColor,
      tables: [
        {
          id: `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          subTopicTitle: firstSubTopicTitle,
          columns: cols,
          rows: [
            createEmptyGridRow(cols, defaultWordType),
            createEmptyGridRow(cols, defaultWordType),
            createEmptyGridRow(cols, defaultWordType),
          ],
        },
      ],
    };
    setTopics((prev) => [...prev, created]);
    setActiveTopicId(created.id);
    setNewTopicTitle('');
  };

  const updateActiveTopic = (updater: (topic: VocabularyTopicGroup) => VocabularyTopicGroup) => {
    if (!activeTopic) return;
    setTopics((prev) => prev.map((t) => (t.id === activeTopic.id ? updater(t) : t)));
  };

  const moveTopic = (idx: number, delta: -1 | 1) => {
    const next = [...topics];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(idx, 1);
    if (moved) next.splice(target, 0, moved);
    setTopics(next);
  };

  const deleteTopic = (topicId: string) => {
    const remaining = topics.filter((t) => t.id !== topicId);
    setTopics(remaining);
    if (activeTopicId === topicId) {
      setActiveTopicId(remaining[0]?.id ?? '');
    }
  };

  // --- Sub-Topic Table Management inside Active Topic ---
  const addSubTopicTable = (subTitle: string) => {
    if (!activeTopic) return;
    const clean = subTitle.trim();
    if (!clean) return;
    const cols = createDefaultColumns(activeTopic.defaultWordType);
    const createdTable: VocabularySubTopicTable = {
      id: `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      subTopicTitle: clean,
      columns: cols,
      rows: [
        createEmptyGridRow(cols, activeTopic.defaultWordType),
        createEmptyGridRow(cols, activeTopic.defaultWordType),
        createEmptyGridRow(cols, activeTopic.defaultWordType),
      ],
    };
    updateActiveTopic((tp) => ({ ...tp, tables: [...tp.tables, createdTable] }));
    setNewSubTopicTitle('');
  };

  const updateTable = (
    tableId: string,
    updater: (tbl: VocabularySubTopicTable) => VocabularySubTopicTable,
  ) => {
    updateActiveTopic((tp) => ({
      ...tp,
      tables: tp.tables.map((tbl) => (tbl.id === tableId ? updater(tbl) : tbl)),
    }));
  };

  const moveTable = (idx: number, delta: -1 | 1) => {
    if (!activeTopic) return;
    const next = [...activeTopic.tables];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(idx, 1);
    if (moved) next.splice(target, 0, moved);
    updateActiveTopic((tp) => ({ ...tp, tables: next }));
  };

  const duplicateTable = (tbl: VocabularySubTopicTable) => {
    const cloned: VocabularySubTopicTable = {
      ...tbl,
      id: `tbl-${Date.now()}`,
      subTopicTitle: `${tbl.subTopicTitle} (Copy)`,
      rows: tbl.rows.map((r, i) => ({
        ...r,
        id: `row-${Date.now()}-${i}`,
        cells: { ...r.cells },
      })),
    };
    updateActiveTopic((tp) => ({ ...tp, tables: [...tp.tables, cloned] }));
  };

  const deleteTable = (tableId: string) => {
    updateActiveTopic((tp) => ({
      ...tp,
      tables: tp.tables.filter((tbl) => tbl.id !== tableId),
    }));
  };

  // --- Dynamic Column & Row Grid Operations ---
  const addColumnToTable = (tableId: string, customLabel?: string) => {
    const label = (customLabel ?? newColumnLabelByTable[tableId] ?? '').trim() || 'New Column';
    const newColId = `col-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newCol: VocabularyColumnDef = {
      id: newColId,
      label,
      kind: 'text',
      speakable: false,
    };
    updateTable(tableId, (tbl) => ({
      ...tbl,
      columns: [...tbl.columns, newCol],
      rows: tbl.rows.map((r) => ({
        ...r,
        cells: { ...r.cells, [newColId]: '' },
      })),
    }));
    setNewColumnLabelByTable((prev) => ({ ...prev, [tableId]: '' }));
  };

  const renameColumn = (tableId: string, colId: string, nextLabel: string) => {
    updateTable(tableId, (tbl) => ({
      ...tbl,
      columns: tbl.columns.map((c) => (c.id === colId ? { ...c, label: nextLabel } : c)),
    }));
  };

  const toggleColumnSpeakable = (tableId: string, colId: string) => {
    updateTable(tableId, (tbl) => ({
      ...tbl,
      columns: tbl.columns.map((c) =>
        c.id === colId ? { ...c, speakable: !c.speakable } : c,
      ),
    }));
  };

  const moveColumn = (tableId: string, colIdx: number, delta: -1 | 1) => {
    updateTable(tableId, (tbl) => {
      const nextCols = [...tbl.columns];
      const target = colIdx + delta;
      if (target < 0 || target >= nextCols.length) return tbl;
      const [moved] = nextCols.splice(colIdx, 1);
      if (moved) nextCols.splice(target, 0, moved);
      return { ...tbl, columns: nextCols };
    });
  };

  const deleteColumn = (tableId: string, colId: string) => {
    updateTable(tableId, (tbl) => {
      if (tbl.columns.length <= 1) return tbl;
      return {
        ...tbl,
        columns: tbl.columns.filter((c) => c.id !== colId),
      };
    });
  };

  const addRowsToTable = (tableId: string, count: number) => {
    if (!activeTopic) return;
    updateTable(tableId, (tbl) => {
      const added = Array.from({ length: count }).map(() =>
        createEmptyGridRow(tbl.columns, activeTopic.defaultWordType),
      );
      return { ...tbl, rows: [...tbl.rows, ...added] };
    });
  };

  const updateCell = (tableId: string, rowId: string, col: VocabularyColumnDef, value: string) => {
    updateTable(tableId, (tbl) => ({
      ...tbl,
      rows: tbl.rows.map((r) => {
        if (r.id !== rowId) return r;
        return {
          ...r,
          wordType: col.kind === 'word_type' ? value : r.wordType,
          cells: { ...r.cells, [col.id]: value },
        };
      }),
    }));
  };

  const moveRow = (tableId: string, rowIdx: number, delta: -1 | 1) => {
    updateTable(tableId, (tbl) => {
      const nextRows = [...tbl.rows];
      const target = rowIdx + delta;
      if (target < 0 || target >= nextRows.length) return tbl;
      const [moved] = nextRows.splice(rowIdx, 1);
      if (moved) nextRows.splice(target, 0, moved);
      return { ...tbl, rows: nextRows };
    });
  };

  const deleteRow = (tableId: string, rowId: string) => {
    updateTable(tableId, (tbl) => ({
      ...tbl,
      rows: tbl.rows.filter((r) => r.id !== rowId),
    }));
  };

  const totalWordsInCurrentBank = useMemo(
    () => topics.reduce((sum, tp) => sum + countWordsInTopic(tp), 0),
    [topics],
  );

  const totalTablesInCurrentBank = useMemo(
    () => topics.reduce((sum, tp) => sum + (tp.tables?.length ?? 0), 0),
    [topics],
  );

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
      setFeedback({
        type: 'success',
        text: 'Google Drive path saved. You do not need to enter it again unless you want to change it.',
      });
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
      (sourceLabel.toLowerCase().endsWith('.json') ? sourceLabel : `${sourceLabel || 'vocabulary'}.json`);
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
            : 'Vocabulary was imported, but the JSON file could not be saved to Google Drive.',
      });
      return ' JSON file was not saved to Google Drive.';
    }
  };

  const applyImportedVocabularyJson = async (text: string, sourceLabel: string) => {
    if (!countryCode) {
      setFeedback({ type: 'error', text: 'Please select a Country first.' });
      return false;
    }
    if (!categoryId) {
      setFeedback({ type: 'error', text: 'Please select a Course Category first.' });
      return false;
    }
    setImportFileName(sourceLabel);
    setJsonCodeErrors([]);
    setImportPending(true);
    try {
      const parsed = parseVocabularyJson(text);
      if (!parsed.bank || parsed.errors.length > 0) {
        setJsonCodeErrors(parsed.errors);
        setFeedback({
          type: 'error',
          text: parsed.errors[0] || 'JSON import failed. Fix the JSON and try again.',
        });
        return false;
      }

      const imported = parsed.bank;
      const nextTitle =
        imported.title ||
        title.trim() ||
        (selectedSubCategoryObj
          ? `${selectedSubCategoryObj.title} — Vocabulary Master Bank`
          : `${selectedCategoryObj?.title ?? 'Course'} — Vocabulary Bank`);
      const nextDescription = imported.description || description;
      const nextLocale = imported.ttsLocale || ttsLocale || 'ja-JP';
      const nextStatus = imported.status ?? 'DRAFT';
      const wordCount = countWordsInImportedBank(imported);

      setTitle(nextTitle);
      setDescription(nextDescription);
      setTtsLocale(nextLocale);
      setStatus(nextStatus);
      setTopics(imported.topics);
      setActiveTopicId(imported.topics[0]?.id ?? '');

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/vocabulary-banks`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: bankId || undefined,
          categoryId,
          categoryTitle: selectedCategoryObj?.title ?? '',
          subCategoryId,
          subCategoryTitle: selectedSubCategoryObj?.title ?? '',
          title: nextTitle,
          description: nextDescription,
          ttsLocale: nextLocale,
          accentColor: imported.topics[0]?.accentColor || '#0B5FFF',
          topics: imported.topics,
          status: nextStatus,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || 'Failed to save the imported vocabulary bank');
      }
      const saved = (await res.json()) as VocabularyBankRecord;
      setBankId(saved.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-vocabulary-banks'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-vocabulary-banks'] }),
      ]);
      broadcastVocabularyUpdate();
      const driveNotice = await saveImportedJsonToDrive(text, sourceLabel);
      setFeedback({
        type: 'success',
        text: `Imported "${saved.title}" from ${sourceLabel} (${imported.topics.length} topics, ${wordCount} words).${driveNotice}`,
      });
      return true;
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'JSON import failed.',
      });
      return false;
    } finally {
      setImportPending(false);
    }
  };

  const handleImportVocabularyFile = async (file: File | undefined) => {
    if (!file) return;
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(file.name);
    const text = await file.text();
    setJsonCodeText(formatJsonForView(text));
    setJsonCodeOpen(true);
    await applyImportedVocabularyJson(text, file.name);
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
    setJsonCodeErrors([]);
    setJsonCodeOpen(true);
  };

  const handleRunJsonCode = async () => {
    const ok = await applyImportedVocabularyJson(jsonCodeText, 'JSON code');
    if (ok) setJsonCodeOpen(false);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!countryCode) {
        throw new Error('Please select a Country first.');
      }
      if (!categoryId) {
        throw new Error('Please select a Course Category first.');
      }
      if (!title.trim()) {
        throw new Error('Please enter a Vocabulary Bank title.');
      }
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/vocabulary-banks`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: bankId || undefined,
          categoryId,
          categoryTitle: selectedCategoryObj?.title ?? '',
          subCategoryId,
          subCategoryTitle: selectedSubCategoryObj?.title ?? '',
          title: title.trim(),
          description: description.trim(),
          ttsLocale: ttsLocale.trim() || 'ja-JP',
          accentColor: activeTopic?.accentColor || '#0B5FFF',
          topics,
          status,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || 'Failed to save Vocabulary Bank');
      }
      return (await res.json()) as VocabularyBankRecord;
    },
    onSuccess: async (saved) => {
      setBankId(saved.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-vocabulary-banks'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-vocabulary-banks'] }),
      ]);
      broadcastVocabularyUpdate();
      setFeedback({
        type: 'success',
        text: `Saved "${saved.title}" (${topics.length} Topics, ${totalTablesInCurrentBank} Tables, ${totalWordsInCurrentBank} Words)! Enrolled students in this course now automatically see "Vocabulary" in their Dashboard.`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const deleteBankMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/vocabulary-banks/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete Vocabulary Bank');
      return res.json();
    },
    onSuccess: async () => {
      const remaining = savedBanks.filter((b) => b.id !== bankId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-vocabulary-banks'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-vocabulary-banks'] }),
      ]);
      broadcastVocabularyUpdate();
      hydrateScope(categoryId, subCategoryId, remaining);
      setFeedback({ type: 'success', text: 'Vocabulary Bank deleted.' });
    },
  });

  const suggestedSubTopicsForActive = useMemo(() => {
    if (!activeTopic) return [];
    const matchedPreset = QUICK_TOPIC_PRESETS.find(
      (p) =>
        p.defaultWordType.toLowerCase() === activeTopic.defaultWordType.toLowerCase() ||
        activeTopic.title.toLowerCase().includes(p.defaultWordType.toLowerCase()),
    );
    return matchedPreset?.suggestedSubTopics ?? [
      'People & Family',
      'Places & Buildings',
      'Daily Actions',
      'Food & Drinks',
      'Workplace Safety',
    ];
  }, [activeTopic]);

  return (
    <div className="space-y-6">
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-black uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Content Management • Knowledge Bank
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">
            Advanced Course Vocabulary Bank Studio
          </h1>
          <p className="text-xs text-slate-500">
            Select Country, then Course Category and Sub-Category, organize Topics (Nouns, Verbs,
            Adjectives) into Sub-Topic Tables, upload a JSON file, or paste JSON code to create the
            full vocabulary bank.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">
            Topics: {topics.length} · Tables: {totalTablesInCurrentBank}
          </span>
          <span className="rounded-xl bg-[#F6FDE8] px-3 py-2 text-xs font-extrabold text-black">
            Words: {totalWordsInCurrentBank}
          </span>
          {bankId && (
            <Button
              type="button"
              variant="outline"
              onClick={() => deleteBankMutation.mutate(bankId)}
              className="h-10 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="mr-1 h-4 w-4" />
              Delete Bank
            </Button>
          )}
          <Button
            type="button"
            disabled={saveMutation.isPending || !countryCode || !categoryId}
            onClick={() => saveMutation.mutate()}
            className="h-10 rounded-xl bg-black px-5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending
              ? 'Saving...'
              : bankId
                ? 'Update Vocabulary Bank'
                : 'Publish Vocabulary Bank'}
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

      {/* STEP 1: Bind Course Category, Sub-Category, Audio Locale & Status */}
      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black text-xs font-extrabold text-[#ADFF2F]">
              1
            </span>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
              Select Country, Course Category &amp; Sub-Category
            </h2>
            {bankId ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                Saved in Database • Auto-shown to Enrolled Students
              </span>
            ) : (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700">
                New Vocabulary Bank for This Selection
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const sample = buildSampleJapaneseVocabTopics();
              setTopics(sample);
              setActiveTopicId(sample[0]?.id ?? '');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-xs font-extrabold text-black transition hover:bg-[#ADFF2F]"
          >
            <Wand2 className="h-3.5 w-3.5" />
            + Load Sample Nouns (People &amp; Places) + Verbs Tables
          </button>
        </div>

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
                setBankId('');
                setTitle('');
                setDescription('');
                setTopics([]);
                setActiveTopicId('');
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
                  const subs = getSubCategoriesForCategory(nextCatId);
                  hydrateScope(nextCatId, subs[0]?.id ?? '', savedBanks);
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
                onChange={(e) => hydrateScope(categoryId, e.target.value, savedBanks)}
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
              >
                <option value="">
                  {`-- Entire "${selectedCategoryObj?.title ?? 'Course Category'}" --`}
                </option>
                {subCategoriesForSelected.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Audio / Voice Locale
            </label>
            <input
              value={ttsLocale}
              onChange={(e) => setTtsLocale(e.target.value)}
              placeholder="ja-JP"
              className="h-10 w-full rounded-xl bg-slate-50 px-3 font-mono text-xs font-extrabold"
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

        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Vocabulary Bank Title *
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. JLPT N5 Complete Vocabulary Master Bank"
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
            />
          </div>
          <div className="md:col-span-6">
            <label className="mb-1 block text-[11px] font-extrabold uppercase text-slate-600">
              Short Description (Optional)
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Overview shown on the student Vocabulary page..."
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs"
            />
          </div>
        </div>

        {/* Saved Vocabulary Banks Switcher Pills */}
        {savedBanks.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Saved Course Vocabulary Banks ({savedBanks.length}):
            </span>
            {savedBanks.map((b) => {
              const isCurrent = b.id === bankId;
              const label = b.subCategoryTitle
                ? `${b.categoryTitle} • ${b.subCategoryTitle}`
                : b.categoryTitle || b.title;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => hydrateScope(b.categoryId, b.subCategoryId ?? '', savedBanks)}
                  className={`rounded-xl px-3 py-1 text-xs font-extrabold transition ${
                    isCurrent
                      ? 'bg-black text-[#ADFF2F]'
                      : 'bg-slate-100 text-slate-700 hover:bg-[#F6FDE8]'
                  }`}
                >
                  {label} ({countWordsInBank(b)} words)
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              Import Vocabulary from JSON
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload a complete JSON file or paste JSON code to create the full vocabulary bank.
              You can still add topics and words one by one below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openJsonCodeModal}
              disabled={!countryCode || !categoryId || importPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Code2 className="h-3.5 w-3.5" />
              JSON code
            </button>
            <button
              type="button"
              onClick={() => downloadSampleVocabularyJson()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Download sample JSON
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
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-black disabled:bg-slate-100"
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
                  className="shrink-0 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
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
              placeholder="Japanese_N5_Vocabulary.json"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-black"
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
              title="Vocabulary bank JSON file format"
              hint="Copy this format, fill in the vocabulary topics, then upload the JSON file."
              formatJson={VOCABULARY_JSON_FORMAT}
            />
          </div>
          <input
            type="file"
            accept=".json,application/json"
            disabled={!countryCode || !categoryId || importPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void handleImportVocabularyFile(file);
            }}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#ADFF2F]"
          />
        </div>

        <p className="text-[11px] font-semibold text-slate-500">
          JSON can include title, topics, tables, or a words list.{' '}
          {importFileName ? `Last file: ${importFileName}.` : 'After a file upload, open JSON code to view the uploaded JSON.'}
          {importPending ? ' Importing…' : ''}
        </p>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
          <Upload className="h-3.5 w-3.5" />
          Import saves the vocabulary bank automatically for the selected country and course.
        </div>
      </div>

      {/* STEP 2: Main Topics / Parts of Speech Tabs (Nouns, Verbs, Adjectives, Custom Topics) */}
      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black text-xs font-extrabold text-[#ADFF2F]">
              2
            </span>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                Main Topics / Word Categories (Nouns, Verbs, Adjectives, Custom)
              </h2>
              <p className="text-[11px] text-slate-500">
                Create separate Topic sections inside this Sub-Category, then split each Topic into
                Sub-Topic Tables below.
              </p>
            </div>
          </div>

          {/* Quick-Add Main Topic Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-extrabold uppercase text-slate-400">Quick Add:</span>
            {QUICK_TOPIC_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() =>
                  addTopicGroup(
                    preset.title,
                    preset.defaultWordType,
                    preset.accentColor,
                    preset.suggestedSubTopics[0] ?? 'Core Words',
                  )
                }
                className="rounded-xl bg-[#F6FDE8] px-2.5 py-1 text-[11px] font-extrabold text-[#11183C] ring-1 ring-slate-200/70 transition hover:bg-[#ADFF2F]"
              >
                + {preset.title.split('(')[0]?.trim()}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Topic Creator Row */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 p-3">
          <input
            value={newTopicTitle}
            onChange={(e) => setNewTopicTitle(e.target.value)}
            placeholder="Custom Topic Name (e.g. Nouns, Verbs, SSW Kitchen Tools, Counters...)"
            className="h-9 min-w-[220px] flex-1 rounded-xl bg-white px-3 text-xs font-bold ring-1 ring-slate-200"
          />
          <select
            value={newTopicDefaultType}
            onChange={(e) => setNewTopicDefaultType(e.target.value)}
            className="h-9 rounded-xl bg-white px-3 text-xs font-extrabold text-[#11183C] ring-1 ring-slate-200"
          >
            {WORD_TYPE_OPTIONS.map((wt) => (
              <option key={wt} value={wt}>
                Default Type: {wt}
              </option>
            ))}
          </select>
          <Button
            type="button"
            onClick={() => addTopicGroup(newTopicTitle, newTopicDefaultType)}
            className="h-9 rounded-xl bg-[#0B5FFF] px-4 text-xs font-extrabold text-white hover:bg-[#094AD0]"
          >
            <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
            + Add Main Topic
          </Button>
        </div>

        {/* Topic Tabs Strip */}
        {topics.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {topics.map((tp, idx) => {
              const isSelected = tp.id === activeTopic?.id;
              const topicWords = countWordsInTopic(tp);
              return (
                <div
                  key={tp.id}
                  className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-extrabold transition ${
                    isSelected
                      ? 'border-black bg-black text-white shadow-sm'
                      : 'border-slate-200 bg-white text-[#11183C] hover:bg-slate-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTopicId(tp.id)}
                    className="inline-flex items-center gap-2 text-left"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: tp.accentColor || '#0B5FFF' }}
                    />
                    <span>{tp.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${
                        isSelected ? 'bg-[#ADFF2F] text-black' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tp.tables.length} {tp.tables.length === 1 ? 'table' : 'tables'} ·{' '}
                      {topicWords}w
                    </span>
                  </button>

                  {topics.length > 1 && (
                    <div className="ml-1 flex items-center gap-0.5 border-l border-slate-500/30 pl-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveTopic(idx, -1)}
                        className="rounded p-0.5 opacity-75 hover:opacity-100 disabled:opacity-25"
                        title="Move topic left"
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === topics.length - 1}
                        onClick={() => moveTopic(idx, 1)}
                        className="rounded p-0.5 opacity-75 hover:opacity-100 disabled:opacity-25"
                        title="Move topic right"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTopic(tp.id)}
                        className="rounded p-0.5 text-rose-400 hover:text-rose-500"
                        title="Delete topic"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STEP 3: Active Topic Workspace — Sub-Topic Tables & Dynamic Column/Row Grids */}
      {activeTopic && (
        <div className="space-y-5">
          {/* Active Topic Toolbar: Edit Topic Title/Color + Add Sub-Topic Tables (e.g. People & Places) */}
          <div className="space-y-4 rounded-2xl border-2 border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className="inline-flex h-9 items-center rounded-xl px-3 text-xs font-black text-white"
                  style={{ backgroundColor: activeTopic.accentColor || '#0B5FFF' }}
                >
                  <Layers className="mr-1.5 h-3.5 w-3.5" />
                  ACTIVE TOPIC
                </span>
                <input
                  value={activeTopic.title}
                  onChange={(e) =>
                    updateActiveTopic((tp) => ({ ...tp, title: e.target.value }))
                  }
                  aria-label="Active topic title"
                  className="h-9 rounded-xl bg-slate-50 px-3 text-sm font-extrabold text-[#11183C] ring-1 ring-slate-200"
                />
                <select
                  value={activeTopic.defaultWordType}
                  onChange={(e) =>
                    updateActiveTopic((tp) => ({ ...tp, defaultWordType: e.target.value }))
                  }
                  className="h-9 rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-slate-700 ring-1 ring-slate-200"
                >
                  {WORD_TYPE_OPTIONS.map((wt) => (
                    <option key={wt} value={wt}>
                      Default Word Type: {wt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-slate-400" />
                {COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateActiveTopic((tp) => ({ ...tp, accentColor: hex }))}
                    className={`h-6 w-6 rounded-full transition ${
                      activeTopic.accentColor === hex ? 'scale-110 ring-2 ring-slate-900' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}

                <div className="relative ml-2">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Filter words..."
                    className="h-8 w-40 rounded-xl bg-slate-50 pr-2.5 pl-8 text-xs ring-1 ring-slate-200"
                  />
                </div>
              </div>
            </div>

            {/* Add Sub-Topic Table Bar (e.g. People & Family, Places & Buildings) */}
            <div className="space-y-2.5 rounded-2xl bg-[#F6FDE8]/75 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <Table2 className="h-4 w-4" style={{ color: activeTopic.accentColor }} />
                  Add Sub-Topic Table inside &ldquo;{activeTopic.title}&rdquo;
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500">
                    Quick Sub-Topic Tables:
                  </span>
                  {suggestedSubTopicsForActive.map((subName) => (
                    <button
                      key={subName}
                      type="button"
                      onClick={() => addSubTopicTable(subName)}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#11183C] ring-1 ring-slate-200/80 transition hover:bg-[#ADFF2F]"
                    >
                      + {subName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={newSubTopicTitle}
                  onChange={(e) => setNewSubTopicTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSubTopicTable(newSubTopicTitle);
                    }
                  }}
                  placeholder={`New Sub-Topic Table Name under ${activeTopic.title} (e.g. People & Family, Places & Buildings, Group 1 Verbs...)`}
                  className="h-9 min-w-[240px] flex-1 rounded-xl bg-white px-3 text-xs font-bold ring-1 ring-slate-200"
                />
                <Button
                  type="button"
                  onClick={() => addSubTopicTable(newSubTopicTitle)}
                  className="h-9 rounded-xl bg-black px-4 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  + Create Sub-Topic Table
                </Button>
              </div>
            </div>
          </div>

          {/* Render Every Sub-Topic Table with Full Dynamic Column & Row Grid */}
          {activeTopic.tables.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              No Sub-Topic Tables inside <strong>{activeTopic.title}</strong> yet. Add a Sub-Topic
              Table above (e.g. <em>People &amp; Family</em>, <em>Places &amp; Buildings</em>).
            </div>
          ) : (
            activeTopic.tables.map((tbl, tblIdx) => {
              const q = searchFilter.trim().toLowerCase();
              const visibleRows = q
                ? tbl.rows.filter((r) =>
                    Object.values(r.cells ?? {}).some((v) => v.toLowerCase().includes(q)),
                  )
                : tbl.rows;
              const filledWordCount = countWordsInTable(tbl);

              return (
                <section
                  key={tbl.id}
                  className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-sm"
                >
                  <div
                    className="h-1.5 w-full"
                    style={{ backgroundColor: activeTopic.accentColor || '#0B5FFF' }}
                  />

                  {/* Sub-Topic Table Header & Dynamic Column/Row Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                    <div className="flex min-w-[240px] flex-1 items-center gap-3">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
                        style={{ backgroundColor: activeTopic.accentColor || '#0B5FFF' }}
                      >
                        {tblIdx + 1}
                      </span>
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <input
                          value={tbl.subTopicTitle}
                          onChange={(e) =>
                            updateTable(tbl.id, (cur) => ({
                              ...cur,
                              subTopicTitle: e.target.value,
                            }))
                          }
                          placeholder="Sub-Topic Table Title (e.g. People & Family)"
                          className="h-9 min-w-[210px] rounded-xl bg-white px-3 text-sm font-extrabold text-[#11183C] ring-1 ring-slate-200"
                        />
                        <input
                          value={tbl.subtitle ?? ''}
                          onChange={(e) =>
                            updateTable(tbl.id, (cur) => ({
                              ...cur,
                              subtitle: e.target.value,
                            }))
                          }
                          placeholder="Optional note / subtitle..."
                          className="h-9 min-w-[180px] flex-1 rounded-xl bg-white px-3 text-xs text-slate-600 ring-1 ring-slate-200"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-700 ring-1 ring-slate-200">
                        {tbl.columns.length} Cols · {filledWordCount} Words
                      </span>

                      {/* Add Custom Column Inline */}
                      <div className="flex items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200">
                        <input
                          value={newColumnLabelByTable[tbl.id] ?? ''}
                          onChange={(e) =>
                            setNewColumnLabelByTable((prev) => ({
                              ...prev,
                              [tbl.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addColumnToTable(tbl.id);
                            }
                          }}
                          placeholder="New column name..."
                          className="h-7 w-32 rounded-lg bg-slate-50 px-2 text-[11px] font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => addColumnToTable(tbl.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#EFF6FF] px-2.5 text-[11px] font-extrabold text-[#0B5FFF] hover:bg-blue-100"
                        >
                          <Columns className="h-3 w-3" />
                          + Col
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={tblIdx === 0}
                        onClick={() => moveTable(tblIdx, -1)}
                        title="Move table up"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-[#F6FDE8] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={tblIdx === activeTopic.tables.length - 1}
                        onClick={() => moveTable(tblIdx, 1)}
                        title="Move table down"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-[#F6FDE8] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateTable(tbl)}
                        title="Duplicate table"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-[#F6FDE8]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTable(tbl.id)}
                        title="Delete table"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white text-rose-500 ring-1 ring-slate-200 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Dynamic Editable Vocabulary Grid */}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-[#F6FDE8]/85">
                          <th className="w-10 px-3 py-2.5 text-center text-[10px] font-black text-slate-400">
                            #
                          </th>
                          {tbl.columns.map((col, colIdx) => (
                            <th key={col.id} className="min-w-[155px] px-2.5 py-2.5">
                              <div className="flex items-center justify-between gap-1">
                                <input
                                  value={col.label}
                                  onChange={(e) => renameColumn(tbl.id, col.id, e.target.value)}
                                  aria-label="Column header title"
                                  className="h-7 min-w-0 flex-1 rounded-lg bg-white/90 px-2 text-[11px] font-extrabold text-[#11183C] ring-1 ring-slate-200/80"
                                />
                                <button
                                  type="button"
                                  onClick={() => toggleColumnSpeakable(tbl.id, col.id)}
                                  title={
                                    col.speakable
                                      ? 'Pronunciation Audio Enabled on this column (click to toggle)'
                                      : 'Enable Pronunciation Audio button on this column'
                                  }
                                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                                    col.speakable
                                      ? 'bg-black text-[#ADFF2F]'
                                      : 'bg-white/80 text-slate-400 hover:text-slate-700'
                                  }`}
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                                {colIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => moveColumn(tbl.id, colIdx, -1)}
                                    title="Move column left"
                                    className="rounded p-0.5 text-slate-400 hover:text-black"
                                  >
                                    <ArrowLeft className="h-3 w-3" />
                                  </button>
                                )}
                                {tbl.columns.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => deleteColumn(tbl.id, col.id)}
                                    title="Remove column"
                                    className="rounded p-0.5 text-rose-400 hover:text-rose-600"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </th>
                          ))}
                          <th className="w-24 px-3 py-2.5 text-right text-[10px] font-extrabold uppercase text-slate-500">
                            Actions
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {visibleRows.map((row, rowIdx) => {
                          const primarySpeakCol =
                            tbl.columns.find((c) => c.kind === 'word') ??
                            tbl.columns.find((c) => c.speakable) ??
                            tbl.columns[0];
                          const primaryWordText = primarySpeakCol
                            ? (row.cells?.[primarySpeakCol.id] ?? '')
                            : '';

                          return (
                            <tr key={row.id} className="transition hover:bg-slate-50/75">
                              <td className="px-3 py-2 text-center font-mono text-[11px] font-bold text-slate-400">
                                {rowIdx + 1}
                              </td>

                              {tbl.columns.map((col) => {
                                const cellVal =
                                  col.kind === 'word_type'
                                    ? row.cells?.[col.id] || row.wordType || activeTopic.defaultWordType
                                    : (row.cells?.[col.id] ?? '');

                                if (col.kind === 'word_type') {
                                  return (
                                    <td key={col.id} className="px-2.5 py-2">
                                      <select
                                        value={cellVal}
                                        onChange={(e) =>
                                          updateCell(tbl.id, row.id, col, e.target.value)
                                        }
                                        className={`h-8 w-full rounded-xl px-2.5 text-[11px] font-extrabold ${getWordTypeBadgeStyle(cellVal)}`}
                                      >
                                        {WORD_TYPE_OPTIONS.map((wt) => (
                                          <option key={wt} value={wt}>
                                            {wt}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  );
                                }

                                return (
                                  <td key={col.id} className="px-2.5 py-2">
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        value={cellVal}
                                        onChange={(e) =>
                                          updateCell(tbl.id, row.id, col, e.target.value)
                                        }
                                        placeholder={col.label}
                                        className={`h-8 w-full rounded-xl border border-slate-200/80 bg-white px-2.5 text-xs focus:border-[#0B5FFF] focus:outline-none ${
                                          col.kind === 'word'
                                            ? 'font-extrabold text-[#11183C]'
                                            : 'font-medium text-slate-700'
                                        }`}
                                      />
                                      {col.speakable && cellVal.trim() && (
                                        <button
                                          type="button"
                                          onClick={() => speakVocabularyText(cellVal, ttsLocale)}
                                          title={`Listen to "${cellVal}" (${ttsLocale})`}
                                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F6FDE8] text-black transition hover:bg-[#ADFF2F]"
                                        >
                                          <Volume2 className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                );
                              })}

                              <td className="px-3 py-2 text-right">
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    disabled={!primaryWordText.trim()}
                                    onClick={() => speakVocabularyText(primaryWordText, ttsLocale)}
                                    title="Play word pronunciation"
                                    className="rounded-lg p-1.5 text-[#0B5FFF] hover:bg-blue-50 disabled:opacity-30"
                                  >
                                    <Volume2 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={rowIdx === 0}
                                    onClick={() => moveRow(tbl.id, rowIdx, -1)}
                                    title="Move row up"
                                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={rowIdx === tbl.rows.length - 1}
                                    onClick={() => moveRow(tbl.id, rowIdx, 1)}
                                    title="Move row down"
                                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteRow(tbl.id, row.id)}
                                    title="Delete row"
                                    className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Table Footer: Rapidly Add Unlimited Rows (+1, +5, +10) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addRowsToTable(tbl.id, 1)}
                        className="inline-flex items-center gap-1 rounded-xl bg-black px-3.5 py-1.5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
                      >
                        <Rows3 className="h-3.5 w-3.5" />
                        + Add 1 Row
                      </button>
                      <button
                        type="button"
                        onClick={() => addRowsToTable(tbl.id, 5)}
                        className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#11183C] ring-1 ring-slate-200 hover:bg-[#F6FDE8]"
                      >
                        + Add 5 Rows
                      </button>
                      <button
                        type="button"
                        onClick={() => addRowsToTable(tbl.id, 10)}
                        className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#11183C] ring-1 ring-slate-200 hover:bg-[#F6FDE8]"
                      >
                        + Add 10 Rows
                      </button>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                      <BookOpen className="h-3.5 w-3.5" />
                      Toggle <Volume2 className="mx-0.5 inline h-3 w-3" /> on any column header to
                      enable native audio pronunciation ({ttsLocale})
                    </span>
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {jsonCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="vocab-json-code-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="vocab-json-code-title" className="text-sm font-extrabold text-slate-900">
                  JSON code
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {importFileName && importFileName !== 'JSON code'
                    ? `Uploaded file: ${importFileName}. Review the JSON code here, edit it if needed, then Save and Run.`
                    : 'Paste the full vocabulary JSON, then Save and Run. The vocabulary bank is created automatically for the selected country and course.'}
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
                setJsonCodeText(`${jsonCodeText.slice(0, start)}${pasted}${jsonCodeText.slice(end)}`);
              }}
              placeholder='Paste JSON here, for example { "topics": [ ... ] }'
              spellCheck={false}
              className="mt-4 min-h-[320px] max-h-[50vh] w-full flex-1 resize-y overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs text-slate-800 outline-none focus:border-black"
            />
            <p className="mt-2 text-[11px] font-semibold text-slate-500">
              {jsonCodeText.trim()
                ? `Loaded ${jsonCodeText.length.toLocaleString()} characters. You can review this JSON code, then Save and Run.`
                : 'Paste the complete JSON, or upload a JSON file to view its code here.'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setJsonCodeText(JSON.stringify(SAMPLE_VOCABULARY_JSON, null, 2))}
                className="text-xs font-bold text-slate-600 hover:text-black"
              >
                Insert sample JSON
              </button>
            </div>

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
                className="rounded-xl bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {importPending ? 'Running…' : 'Save and Run'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
