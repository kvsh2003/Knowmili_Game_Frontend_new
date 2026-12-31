import { resolveKanjiStrokePaths } from './kanjiStrokeData';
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
  Copy,
  Download,
  FolderPlus,
  Grid2X2,
  Lightbulb,
  PenTool,
  Plus,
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
import { KANJI_JSON_FORMAT } from '@/features/admin-courses/adminJsonFileFormats';
import {
  COMMON_RADICAL_PRESETS,
  KANJI_LEVEL_TAGS,
  QUICK_KANJI_CHAPTER_PRESETS,
  broadcastKanjiUpdate,
  buildSampleJapaneseKanjiChapters,
  countCompoundsInBank,
  countKanjiInBank,
  countKanjiInChapter,
  createEmptyCompoundWord,
  createEmptyKanjiEntry,
  getReadingUsageBadgeStyle,
  speakKanjiText,
  type KanjiBankRecord,
  type KanjiChapterGroup,
  type KanjiCharacterEntry,
  type KanjiCompoundWord,
  type KanjiReadingUsageType,
} from './kanjiBankShared';
import {
  SAMPLE_KANJI_JSON,
  countKanjiInImportedBank,
  downloadSampleKanjiJson,
  parseKanjiJson,
} from './adminKanjiJsonImport';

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

const COLOR_PRESETS = ['#7C3AED', '#0B5FFF', '#059669', '#EA596F', '#D97706', '#11183C'] as const;

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

export function AdminKanjiBankPage() {
  const queryClient = useQueryClient();

  const [countryCode, setCountryCode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [bankId, setBankId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ttsLocale, setTtsLocale] = useState('ja-JP');
  const [accentColor, setAccentColor] = useState('#7C3AED');
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [chapters, setChapters] = useState<KanjiChapterGroup[]>([]);

  const [activeChapterId, setActiveChapterId] = useState('');
  const [selectedKanjiId, setSelectedKanjiId] = useState('');
  const [rosterView, setRosterView] = useState<'inspector' | 'matrix'>('inspector');

  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [bulkKanjiText, setBulkKanjiText] = useState('');
  const [searchFilter, setSearchFilter] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const initializedRef = useRef(false);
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

  const { data: savedBanks = [], isFetched: banksFetched } = useQuery<KanjiBankRecord[]>({
    queryKey: ['admin-kanji-banks'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/kanji-banks`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as KanjiBankRecord[];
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

  const inferLevelTag = (subTitle?: string): string => {
    const upper = (subTitle ?? '').toUpperCase();
    for (const tag of ['N5', 'N4', 'N3', 'N2', 'N1']) {
      if (upper.includes(tag)) return tag;
    }
    if (upper.includes('JFT')) return 'JFT-A2';
    if (upper.includes('SSW')) return 'SSW';
    return 'N5';
  };

  const hydrateScope = (
    nextCatId: string,
    nextSubId: string,
    banksList: KanjiBankRecord[],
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
      const loadedChapters = matchedBank.chapters ?? [];
      const firstChapter = loadedChapters[0];
      setBankId(matchedBank.id);
      setTitle(matchedBank.title);
      setDescription(matchedBank.description ?? '');
      setTtsLocale(matchedBank.ttsLocale || 'ja-JP');
      setAccentColor(matchedBank.accentColor || '#7C3AED');
      setStatus(matchedBank.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
      setChapters(loadedChapters);
      setActiveChapterId(firstChapter?.id ?? '');
      setSelectedKanjiId(firstChapter?.kanjiList?.[0]?.id ?? '');
    } else {
      const autoLevel = inferLevelTag(sub?.title);
      const autoTitle = sub
        ? `${sub.title} — Kanji Master Bank`
        : cat
          ? `${cat.title} — Foundation Kanji Bank`
          : 'Kanji Bank';
      const starterEntry = createEmptyKanjiEntry(autoLevel);
      const starterChapter: KanjiChapterGroup = {
        id: `ch-${Date.now()}`,
        title: 'Numbers, Time & Core Pictographs (数字・時間)',
        description: 'Foundational Kanji characters with Onyomi, Kunyomi, stroke guides, and compound words.',
        accentColor: '#7C3AED',
        levelBadge: 'Chapter 1',
        kanjiList: [starterEntry],
      };
      setBankId('');
      setTitle(autoTitle);
      setDescription(
        'Structured Kanji curriculum organized by thematic chapters with Onyomi, Kunyomi, stroke order hints, radicals, mnemonics, and compound words (Jukugo).',
      );
      setTtsLocale('ja-JP');
      setAccentColor('#7C3AED');
      setStatus('PUBLISHED');
      setChapters([starterChapter]);
      setActiveChapterId(starterChapter.id);
      setSelectedKanjiId(starterEntry.id);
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

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === activeChapterId) ?? chapters[0] ?? null,
    [chapters, activeChapterId],
  );

  // Keep selectedKanjiId valid inside activeChapter
  useEffect(() => {
    if (!activeChapter) return;
    const list = activeChapter.kanjiList ?? [];
    if (!list.some((k) => k.id === selectedKanjiId)) {
      setSelectedKanjiId(list[0]?.id ?? '');
    }
  }, [activeChapter, selectedKanjiId]);

  const selectedKanji = useMemo(() => {
    if (!activeChapter) return null;
    return (
      (activeChapter.kanjiList ?? []).find((k) => k.id === selectedKanjiId) ??
      activeChapter.kanjiList?.[0] ??
      null
    );
  }, [activeChapter, selectedKanjiId]);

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
      (sourceLabel.toLowerCase().endsWith('.json') ? sourceLabel : `${sourceLabel || 'kanji'}.json`);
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
            : 'Kanji was imported, but the JSON file could not be saved to Google Drive.',
      });
      return ' JSON file was not saved to Google Drive.';
    }
  };

  const applyImportedKanjiJson = async (text: string, sourceLabel: string) => {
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
      const parsed = parseKanjiJson(text);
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
          ? `${selectedSubCategoryObj.title} — Kanji Master Bank`
          : `${selectedCategoryObj?.title ?? 'Course'} — Kanji Bank`);
      const nextDescription = imported.description || description;
      const nextLocale = imported.ttsLocale || ttsLocale || 'ja-JP';
      const nextAccent = imported.accentColor || accentColor || '#7C3AED';
      const nextStatus = imported.status ?? 'DRAFT';
      const kanjiCount = countKanjiInImportedBank(imported);

      setTitle(nextTitle);
      setDescription(nextDescription);
      setTtsLocale(nextLocale);
      setAccentColor(nextAccent);
      setStatus(nextStatus);
      setChapters(imported.chapters);
      setActiveChapterId(imported.chapters[0]?.id ?? '');
      setSelectedKanjiId(imported.chapters[0]?.kanjiList?.[0]?.id ?? '');

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/kanji-banks`, {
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
          accentColor: nextAccent,
          chapters: imported.chapters,
          status: nextStatus,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string | string[] };
        const msg = Array.isArray(errBody.message)
          ? errBody.message.join(', ')
          : errBody.message || 'Failed to save the imported Kanji bank.';
        throw new Error(msg);
      }
      const saved = (await res.json()) as KanjiBankRecord;
      setBankId(saved.id);
      broadcastKanjiUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-kanji-banks'] });
      const driveNotice = await saveImportedJsonToDrive(text, sourceLabel);
      setFeedback({
        type: 'success',
        text: `Imported "${saved.title}" from ${sourceLabel} (${imported.chapters.length} chapters, ${kanjiCount} Kanji).${driveNotice}`,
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

  const handleImportKanjiFile = async (file: File | undefined) => {
    if (!file) return;
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(file.name);
    const text = await file.text();
    setJsonCodeText(formatJsonForView(text));
    setJsonCodeOpen(true);
    await applyImportedKanjiJson(text, file.name);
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
    const ok = await applyImportedKanjiJson(jsonCodeText, 'JSON code');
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
        throw new Error('Please enter a Kanji Bank title.');
      }

      const payload = {
        id: bankId || undefined,
        categoryId,
        categoryTitle: selectedCategoryObj?.title ?? '',
        subCategoryId,
        subCategoryTitle: selectedSubCategoryObj?.title ?? '',
        title: title.trim(),
        description: description.trim(),
        ttsLocale,
        accentColor,
        chapters,
        status,
      };

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/kanji-banks`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string | string[] };
        const msg = Array.isArray(errBody.message)
          ? errBody.message.join(', ')
          : errBody.message || 'Failed to save Kanji Bank.';
        throw new Error(msg);
      }
      return (await res.json()) as KanjiBankRecord;
    },
    onSuccess: async (saved) => {
      setBankId(saved.id);
      broadcastKanjiUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-kanji-banks'] });
      setFeedback({
        type: 'success',
        text: `Saved "${saved.title}" (${countKanjiInBank(saved)} Kanji across ${saved.chapters.length} chapters).`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (targetId: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/kanji-banks/${targetId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete Kanji Bank.');
      return res.json();
    },
    onSuccess: async () => {
      broadcastKanjiUpdate();
      const updated = (
        await queryClient.fetchQuery<KanjiBankRecord[]>({
          queryKey: ['admin-kanji-banks'],
          queryFn: async () => {
            const res = await fetch(`${env.VITE_API_BASE_URL}/admin/kanji-banks`, {
              cache: 'no-store',
            });
            return res.ok ? ((await res.json()) as KanjiBankRecord[]) : [];
          },
        })
      ) ?? [];
      hydrateScope(categoryId, subCategoryId, updated);
      setFeedback({ type: 'success', text: 'Kanji Bank deleted.' });
    },
  });

  // Chapter Helpers
  const addChapter = (preset?: (typeof QUICK_KANJI_CHAPTER_PRESETS)[number]) => {
    const chapterTitle = preset?.title ?? newChapterTitle.trim();
    if (!chapterTitle) return;
    const defaultLevel = inferLevelTag(selectedSubCategoryObj?.title);
    const starterEntry = createEmptyKanjiEntry(defaultLevel);
    const nextChapter: KanjiChapterGroup = {
      id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: chapterTitle,
      description: preset?.description ?? 'Thematic Kanji lesson unit.',
      accentColor: preset?.accentColor ?? accentColor,
      levelBadge: preset?.levelBadge ?? `Chapter ${chapters.length + 1}`,
      kanjiList: [starterEntry],
    };
    setChapters((prev) => [...prev, nextChapter]);
    setActiveChapterId(nextChapter.id);
    setSelectedKanjiId(starterEntry.id);
    if (!preset) setNewChapterTitle('');
  };

  const updateActiveChapter = (patch: Partial<KanjiChapterGroup>) => {
    if (!activeChapter) return;
    setChapters((prev) =>
      prev.map((ch) => (ch.id === activeChapter.id ? { ...ch, ...patch } : ch)),
    );
  };

  const moveChapter = (chapterId: string, dir: -1 | 1) => {
    setChapters((prev) => {
      const idx = prev.findIndex((c) => c.id === chapterId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const item = copy[idx];
      if (!item) return prev;
      copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeChapter = (chapterId: string) => {
    if (chapters.length <= 1) return;
    const remaining = chapters.filter((c) => c.id !== chapterId);
    setChapters(remaining);
    if (activeChapterId === chapterId) {
      setActiveChapterId(remaining[0]?.id ?? '');
      setSelectedKanjiId(remaining[0]?.kanjiList?.[0]?.id ?? '');
    }
  };

  // Kanji Entry Helpers
  const addKanjiToActiveChapter = () => {
    if (!activeChapter) return;
    const defaultLevel = inferLevelTag(selectedSubCategoryObj?.title);
    const entry = createEmptyKanjiEntry(defaultLevel);
    updateActiveChapter({
      kanjiList: [...(activeChapter.kanjiList ?? []), entry],
    });
    setSelectedKanjiId(entry.id);
  };

  const bulkAddKanjiCharacters = () => {
    if (!activeChapter || !bulkKanjiText.trim()) return;
    const defaultLevel = inferLevelTag(selectedSubCategoryObj?.title);
    // Split by spaces, commas, or individual CJK characters if pasted without spaces
    const rawTokens = bulkKanjiText
      .split(/[\s,、，]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const chars: string[] = [];
    for (const token of rawTokens) {
      if (token.length > 1) {
        for (const ch of Array.from(token)) {
          if (ch.trim()) chars.push(ch);
        }
      } else {
        chars.push(token);
      }
    }
    const existingChars = new Set(
      (activeChapter.kanjiList ?? []).map((k) => k.character.trim()).filter(Boolean),
    );
    const created: KanjiCharacterEntry[] = [];
    for (const ch of chars) {
      if (existingChars.has(ch)) continue;
      existingChars.add(ch);
      created.push({
        ...createEmptyKanjiEntry(defaultLevel),
        character: ch,
      });
    }
    const firstCreated = created[0];
    if (!firstCreated) {
      setBulkKanjiText('');
      return;
    }
    const cleanedExisting = (activeChapter.kanjiList ?? []).filter(
      (k) => k.character.trim() || k.meaning.trim(),
    );
    updateActiveChapter({
      kanjiList: [...cleanedExisting, ...created],
    });
    setSelectedKanjiId(firstCreated.id);
    setBulkKanjiText('');
  };

  const updateKanjiEntry = (kanjiId: string, patch: Partial<KanjiCharacterEntry>) => {
    if (!activeChapter) return;
    updateActiveChapter({
      kanjiList: (activeChapter.kanjiList ?? []).map((k) =>
        k.id === kanjiId ? { ...k, ...patch } : k,
      ),
    });
  };

  const moveKanjiEntry = (kanjiId: string, dir: -1 | 1) => {
    if (!activeChapter) return;
    const list = [...(activeChapter.kanjiList ?? [])];
    const idx = list.findIndex((k) => k.id === kanjiId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    const moved = list[idx];
    if (!moved) return;
    list.splice(idx, 1);
    list.splice(target, 0, moved);
    updateActiveChapter({ kanjiList: list });
  };

  const duplicateKanjiEntry = (entry: KanjiCharacterEntry) => {
    if (!activeChapter) return;
    const cloned: KanjiCharacterEntry = {
      ...entry,
      id: `kj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      compounds: (entry.compounds ?? []).map((c) => ({
        ...c,
        id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      })),
    };
    updateActiveChapter({
      kanjiList: [...(activeChapter.kanjiList ?? []), cloned],
    });
    setSelectedKanjiId(cloned.id);
  };

  const removeKanjiEntry = (kanjiId: string) => {
    if (!activeChapter) return;
    const current = activeChapter.kanjiList ?? [];
    if (current.length <= 1) {
      const fresh = createEmptyKanjiEntry(inferLevelTag(selectedSubCategoryObj?.title));
      updateActiveChapter({ kanjiList: [fresh] });
      setSelectedKanjiId(fresh.id);
      return;
    }
    const remaining = current.filter((k) => k.id !== kanjiId);
    updateActiveChapter({ kanjiList: remaining });
    if (selectedKanjiId === kanjiId) {
      setSelectedKanjiId(remaining[0]?.id ?? '');
    }
  };

  // Compound Word (Jukugo) Helpers for Selected Kanji
  const addCompoundToSelected = (readingType: KanjiReadingUsageType = 'Onyomi') => {
    if (!selectedKanji) return;
    updateKanjiEntry(selectedKanji.id, {
      compounds: [...(selectedKanji.compounds ?? []), createEmptyCompoundWord(readingType)],
    });
  };

  const updateCompoundOnSelected = (compoundId: string, patch: Partial<KanjiCompoundWord>) => {
    if (!selectedKanji) return;
    updateKanjiEntry(selectedKanji.id, {
      compounds: (selectedKanji.compounds ?? []).map((c) =>
        c.id === compoundId ? { ...c, ...patch } : c,
      ),
    });
  };

  const removeCompoundOnSelected = (compoundId: string) => {
    if (!selectedKanji) return;
    updateKanjiEntry(selectedKanji.id, {
      compounds: (selectedKanji.compounds ?? []).filter((c) => c.id !== compoundId),
    });
  };

  const loadSampleKanjiPack = () => {
    const sample = buildSampleJapaneseKanjiChapters();
    setChapters(sample);
    setActiveChapterId(sample[0]?.id ?? '');
    setSelectedKanjiId(sample[0]?.kanjiList?.[0]?.id ?? '');
    setFeedback({
      type: 'success',
      text: 'Loaded sample multi-chapter JLPT N5 Kanji Pack (Time & Nature, People & School, Core Action Kanji). Click "Save & Publish Kanji Bank" to persist.',
    });
  };

  const filteredActiveKanjiList = useMemo(() => {
    const list = activeChapter?.kanjiList ?? [];
    const q = searchFilter.trim().toLowerCase();
    if (!q) return list;
    return list.filter((k) => {
      return (
        k.character.toLowerCase().includes(q) ||
        k.meaning.toLowerCase().includes(q) ||
        k.onyomi.toLowerCase().includes(q) ||
        k.kunyomi.toLowerCase().includes(q) ||
        k.radical.toLowerCase().includes(q) ||
        (k.compounds ?? []).some(
          (c) =>
            c.word.toLowerCase().includes(q) ||
            c.reading.toLowerCase().includes(q) ||
            c.meaning.toLowerCase().includes(q),
        )
      );
    });
  }, [activeChapter, searchFilter]);

  const draftBankSummary: KanjiBankRecord = {
    id: bankId,
    categoryId,
    categoryTitle: selectedCategoryObj?.title ?? '',
    subCategoryId,
    subCategoryTitle: selectedSubCategoryObj?.title ?? '',
    title,
    description,
    ttsLocale,
    accentColor,
    chapters,
    status,
  };
  const totalKanjiCount = countKanjiInBank(draftBankSummary);
  const totalCompoundsCount = countCompoundsInBank(draftBankSummary);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Studio Hero Banner */}
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#11183C] via-[#1E1B4B] to-[#7C3AED] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>KNOWLEDGE BANK • KANJI CURRICULUM STUDIO</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Course-Bound Multi-Chapter Kanji Bank
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/80">
              Select Country, then Course Category and Sub-Category, organize characters into
              thematic chapters, upload a JSON file, or paste JSON code to create the full Kanji
              bank.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
              <span className="rounded-xl bg-white/15 px-3 py-1.5">
                {savedBanks.length} Saved Kanji {savedBanks.length === 1 ? 'Bank' : 'Banks'}
              </span>
              <span className="rounded-xl bg-white/15 px-3 py-1.5">
                {chapters.length} Thematic {chapters.length === 1 ? 'Chapter' : 'Chapters'}
              </span>
              <span className="rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-black">
                {totalKanjiCount} Kanji • {totalCompoundsCount} Compound Words
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={loadSampleKanjiPack}
              className="rounded-2xl border-white/25 bg-white/10 text-xs font-extrabold text-white hover:bg-white/20"
            >
              <Wand2 className="mr-1.5 h-4 w-4" />
              Load Sample N5 Kanji Pack
            </Button>

            {bankId && (
              <Button
                type="button"
                variant="outline"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(bankId)}
                className="rounded-2xl border-rose-300/40 bg-rose-500/20 text-xs font-extrabold text-rose-100 hover:bg-rose-500/35"
              >
                <Trash2 className="mr-1.5 h-4 w-4" />
                Delete Bank
              </Button>
            )}

            <Button
              type="button"
              disabled={saveMutation.isPending || !countryCode || !categoryId}
              onClick={() => saveMutation.mutate()}
              className="rounded-2xl bg-[#ADFF2F] px-5 text-xs font-black text-black shadow-md hover:bg-[#9ef01a]"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save & Publish Kanji Bank'}
            </Button>
          </div>
        </div>

        {/* Existing Saved Kanji Banks Switcher */}
        {savedBanks.length > 0 && (
          <div className="mt-6 border-t border-white/15 pt-4">
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-white/70">
              Saved Course & Sub-Category Kanji Banks
            </p>
            <div className="flex flex-wrap gap-2">
              {savedBanks.map((b) => {
                const isCurrent =
                  b.categoryId === categoryId && (b.subCategoryId ?? '') === subCategoryId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => hydrateScope(b.categoryId, b.subCategoryId ?? '', savedBanks)}
                    className={`inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-extrabold transition ${
                      isCurrent
                        ? 'bg-[#ADFF2F] text-black shadow-md'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>
                      {b.categoryTitle || 'Course'}
                      {b.subCategoryTitle ? ` • ${b.subCategoryTitle}` : ' • All Tracks'}
                    </span>
                    <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px]">
                      {countKanjiInBank(b)} 字
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-extrabold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* STEP 1: Course Category & Sub-Category Scope */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
              Step 1 • Curriculum Scope
            </span>
            <h2 className="text-lg font-black text-slate-900">
              Bind Kanji Bank to Country, Course Category &amp; Sub-Category
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAccentColor(c)}
                className={`h-6 w-6 rounded-full transition ${
                  accentColor === c ? 'scale-110 ring-2 ring-black ring-offset-2' : 'opacity-75'
                }`}
                style={{ backgroundColor: c }}
                title={`Accent ${c}`}
              />
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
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
                setChapters([]);
                setActiveChapterId('');
                setSelectedKanjiId('');
              }}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
            >
              <option value="">Select Country...</option>
              {publishedCountries.map((country) => (
                <option key={country.id} value={country.code}>
                  {country.flagEmoji ? `${country.flagEmoji} ` : ''}
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </div>

          {countryCode && (
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                2. Course Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  const subs = getSubCategoriesForCategory(nextCat);
                  hydrateScope(nextCat, subs[0]?.id ?? '', savedBanks);
                }}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
              >
                <option value="">Select Course Category...</option>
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
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                3. Sub-Category
              </label>
              <select
                value={subCategoryId}
                onChange={(e) => hydrateScope(categoryId, e.target.value, savedBanks)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
              >
                <option value="">Entire Course Category (General)</option>
                {subCategoriesForSelected.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
              4. Kanji Bank Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. JLPT N5 Complete Kanji Bank"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                Audio Locale
              </label>
              <select
                value={ttsLocale}
                onChange={(e) => setTtsLocale(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
              >
                <option value="ja-JP">ja-JP (Japanese)</option>
                <option value="zh-CN">zh-CN (Chinese)</option>
                <option value="ko-KR">ko-KR (Korean)</option>
                <option value="en-US">en-US (English)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-slate-700">
                Visibility
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-3">
          <label className="mb-1 block text-xs font-extrabold text-slate-700">
            Curriculum Overview / Study Guidance
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what learners will master in this Sub-Category Kanji Bank..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-black focus:bg-white"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
              JSON Import
            </span>
            <h2 className="text-lg font-black text-slate-900">Import Kanji from JSON</h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload a complete JSON file or paste JSON code to create the full Kanji bank. You can
              still add chapters and characters one by one below.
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
              onClick={() => downloadSampleKanjiJson()}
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
              placeholder="Japanese_N5_Kanji.json"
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
              title="Kanji bank JSON file format"
              hint="Copy this format, fill in the Kanji chapters, then upload the JSON file."
              formatJson={KANJI_JSON_FORMAT}
            />
          </div>
          <input
            type="file"
            accept=".json,application/json"
            disabled={!countryCode || !categoryId || importPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void handleImportKanjiFile(file);
            }}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#ADFF2F]"
          />
        </div>

        <p className="text-[11px] font-semibold text-slate-500">
          JSON can include title, chapters, or a kanji list.{' '}
          {importFileName
            ? `Last file: ${importFileName}.`
            : 'After a file upload, open JSON code to view the uploaded JSON.'}
          {importPending ? ' Importing…' : ''}
        </p>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
          <Upload className="h-3.5 w-3.5" />
          Import saves the Kanji bank automatically for the selected country and course.
        </div>
      </section>

      {/* STEP 2: Thematic Chapters / Units inside the Sub-Category */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
              Step 2 • Thematic Chapters / Lesson Units
            </span>
            <h2 className="text-lg font-black text-slate-900">
              Organize Kanji into Logical Study Chapters
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addChapter();
                }
              }}
              placeholder="Custom chapter (e.g. Food & Cooking 食)..."
              className="w-64 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-black focus:bg-white"
            />
            <Button
              type="button"
              onClick={() => addChapter()}
              className="rounded-2xl bg-black px-4 text-xs font-extrabold text-white hover:bg-slate-800"
            >
              <FolderPlus className="mr-1.5 h-3.5 w-3.5" />
              Add Chapter
            </Button>
          </div>
        </div>

        {/* Quick Preset Chapter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Quick Add Unit:
          </span>
          {QUICK_KANJI_CHAPTER_PRESETS.map((preset) => (
            <button
              key={preset.title}
              type="button"
              onClick={() => addChapter(preset)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-slate-400 hover:bg-white"
            >
              <Plus className="h-3 w-3 text-[#7C3AED]" />
              <span>{preset.title}</span>
            </button>
          ))}
        </div>

        {/* Chapter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
          {chapters.map((ch, idx) => {
            const isActive = activeChapter?.id === ch.id;
            return (
              <div
                key={ch.id}
                className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-extrabold transition ${
                  isActive
                    ? 'border-transparent text-white shadow-md'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
                style={isActive ? { backgroundColor: ch.accentColor || '#7C3AED' } : undefined}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveChapterId(ch.id);
                    setSelectedKanjiId(ch.kanjiList?.[0]?.id ?? '');
                  }}
                  className="inline-flex items-center gap-2 text-left"
                >
                  <span
                    className={`rounded-lg px-1.5 py-0.5 text-[10px] font-black ${
                      isActive ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span>{ch.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      isActive ? 'bg-black/25 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    {countKanjiInChapter(ch)} 字
                  </span>
                </button>

                {isActive && (
                  <div className="ml-1 flex items-center gap-0.5 border-l border-white/25 pl-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveChapter(ch.id, -1)}
                      className="rounded p-0.5 hover:bg-white/20 disabled:opacity-30"
                      title="Move chapter left"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === chapters.length - 1}
                      onClick={() => moveChapter(ch.id, 1)}
                      className="rounded p-0.5 hover:bg-white/20 disabled:opacity-30"
                      title="Move chapter right"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                    {chapters.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeChapter(ch.id)}
                        className="rounded p-0.5 text-rose-100 hover:bg-rose-500/40"
                        title="Delete chapter"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active Chapter Metadata Bar */}
        {activeChapter && (
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="mb-1 block text-[11px] font-extrabold text-slate-600">
                Active Chapter Title
              </label>
              <input
                type="text"
                value={activeChapter.title}
                onChange={(e) => updateActiveChapter({ title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-black"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-extrabold text-slate-600">
                Unit Badge
              </label>
              <input
                type="text"
                value={activeChapter.levelBadge}
                onChange={(e) => updateActiveChapter({ levelBadge: e.target.value })}
                placeholder="Chapter 1"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-black"
              />
            </div>
            <div className="md:col-span-6">
              <label className="mb-1 block text-[11px] font-extrabold text-slate-600">
                Chapter Study Goal
              </label>
              <input
                type="text"
                value={activeChapter.description}
                onChange={(e) => updateActiveChapter({ description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-black"
              />
            </div>
          </div>
        )}
      </section>

      {/* STEP 3: Kanji Roster + Deep Character Inspector OR Fast Matrix Grid */}
      {activeChapter && (
        <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          {/* Toolbar: Add Kanji, Bulk Paste Kanji, Search, View Mode Switcher */}
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={addKanjiToActiveChapter}
                className="rounded-2xl bg-[#7C3AED] px-4 text-xs font-extrabold text-white hover:bg-[#6D28D9]"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Add Kanji Card
              </Button>

              <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1 pl-3">
                <input
                  type="text"
                  value={bulkKanjiText}
                  onChange={(e) => setBulkKanjiText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      bulkAddKanjiCharacters();
                    }
                  }}
                  placeholder="Bulk paste Kanji (e.g. 山 川 火 木 金 土)..."
                  className="w-56 bg-transparent text-xs font-bold text-slate-900 outline-none"
                />
                <button
                  type="button"
                  onClick={bulkAddKanjiCharacters}
                  className="rounded-xl bg-black px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-slate-800"
                >
                  + Bulk Add
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Filter character, reading, meaning..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs font-semibold text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setRosterView('inspector')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                    rosterView === 'inspector'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Grid2X2 className="h-3.5 w-3.5" />
                  Inspector Studio
                </button>
                <button
                  type="button"
                  onClick={() => setRosterView('matrix')}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                    rosterView === 'matrix'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Quick Spreadsheet Table
                </button>
              </div>
            </div>
          </div>

          {rosterView === 'matrix' ? (
            /* QUICK SPREADSHEET MATRIX TABLE VIEW */
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[960px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    <th className="w-12 px-3 py-3 text-center">#</th>
                    <th className="w-24 px-3 py-3">Kanji (字)</th>
                    <th className="px-3 py-3">Core Meaning</th>
                    <th className="px-3 py-3">On&apos;yomi (音読み)</th>
                    <th className="px-3 py-3">Kun&apos;yomi (訓読み)</th>
                    <th className="w-24 px-3 py-3">Strokes</th>
                    <th className="w-28 px-3 py-3">Radical</th>
                    <th className="w-28 px-3 py-3">Level</th>
                    <th className="w-32 px-3 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredActiveKanjiList.map((kj, idx) => (
                    <tr key={kj.id} className="hover:bg-purple-50/30">
                      <td className="px-3 py-2.5 text-center text-xs font-bold text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={kj.character}
                          onChange={(e) =>
                            updateKanjiEntry(kj.id, { character: e.target.value })
                          }
                          placeholder="日"
                          className="w-16 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-center text-xl font-black text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={kj.meaning}
                          onChange={(e) => updateKanjiEntry(kj.id, { meaning: e.target.value })}
                          placeholder="Day, Sun"
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={kj.onyomi}
                          onChange={(e) => updateKanjiEntry(kj.id, { onyomi: e.target.value })}
                          placeholder="ニチ, ジツ"
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-purple-800 outline-none focus:border-[#7C3AED]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={kj.kunyomi}
                          onChange={(e) => updateKanjiEntry(kj.id, { kunyomi: e.target.value })}
                          placeholder="ひ, -び, -か"
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 outline-none focus:border-[#7C3AED]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={1}
                          max={35}
                          value={kj.strokeCount}
                          onChange={(e) =>
                            updateKanjiEntry(kj.id, {
                              strokeCount: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={kj.radical}
                          onChange={(e) => updateKanjiEntry(kj.id, { radical: e.target.value })}
                          placeholder="日"
                          className="w-24 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={kj.levelTag}
                          onChange={(e) =>
                            updateKanjiEntry(kj.id, { levelTag: e.target.value })
                          }
                          className="w-24 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-900 outline-none"
                        >
                          {KANJI_LEVEL_TAGS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {lvl}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedKanjiId(kj.id);
                              setRosterView('inspector');
                            }}
                            className="rounded-lg bg-purple-100 px-2 py-1 text-[11px] font-extrabold text-purple-800 hover:bg-purple-200"
                          >
                            Details ({kj.compounds?.length ?? 0})
                          </button>
                          <button
                            type="button"
                            onClick={() => removeKanjiEntry(kj.id)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                            title="Remove Kanji"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            /* SPLIT MASTER-DETAIL KANJI INSPECTOR STUDIO */
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Column: Visual Kanji Character Tiles Roster */}
              <div className="space-y-3 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Chapter Kanji Tiles ({filteredActiveKanjiList.length})
                  </p>
                </div>

                <div className="grid max-h-[680px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-2">
                  {filteredActiveKanjiList.map((kj, idx) => {
                    const isSelected = selectedKanji?.id === kj.id;
                    return (
                      <div
                        key={kj.id}
                        onClick={() => setSelectedKanjiId(kj.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setSelectedKanjiId(kj.id);
                        }}
                        className={`group relative cursor-pointer rounded-2xl border p-3 transition ${
                          isSelected
                            ? 'border-[#7C3AED] bg-purple-50/70 ring-2 ring-[#7C3AED]/25'
                            : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-400">
                          <span>#{idx + 1}</span>
                          <span className="rounded-md bg-white px-1.5 py-0.5 text-slate-600 ring-1 ring-slate-200">
                            {kj.strokeCount}画
                          </span>
                        </div>

                        <div className="my-2 text-center text-3xl font-black text-slate-900">
                          {kj.character || '？'}
                        </div>

                        <p className="truncate text-center text-xs font-extrabold text-slate-800">
                          {kj.meaning || 'Untitled meaning'}
                        </p>
                        <p className="mt-0.5 truncate text-center text-[10px] font-semibold text-purple-700">
                          {kj.onyomi || kj.kunyomi || 'Add readings'}
                        </p>

                        <div
                          className="mt-2 flex items-center justify-center gap-1 border-t border-slate-200/70 pt-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => moveKanjiEntry(kj.id, -1)}
                            disabled={idx === 0}
                            className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                            title="Move earlier"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveKanjiEntry(kj.id, 1)}
                            disabled={idx === filteredActiveKanjiList.length - 1}
                            className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
                            title="Move later"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => duplicateKanjiEntry(kj)}
                            className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                            title="Duplicate"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeKanjiEntry(kj.id)}
                            className="rounded p-1 text-rose-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Deep Kanji Pedagogical Inspector */}
              {selectedKanji && (
                <div className="space-y-5 rounded-3xl border border-slate-200 bg-slate-50/60 p-5 lg:col-span-8">
                  {/* Top Row: Calligraphic Genko Yoshi Tile + Primary Identity Fields */}
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    {/* Genko Yoshi 4-Quadrant Calligraphy Square */}
                    <div className="flex shrink-0 flex-col items-center gap-2">
                      <div className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-3xl border-2 border-[#7C3AED]/40 bg-white shadow-sm">
                        <div className="pointer-events-none absolute inset-0 border-b border-dashed border-purple-200" style={{ height: '50%' }} />
                        <div className="pointer-events-none absolute inset-0 border-r border-dashed border-purple-200" style={{ width: '50%' }} />
                        <span className="relative z-10 text-6xl font-black text-slate-900">
                          {selectedKanji.character || '字'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!selectedKanji.character}
                        onClick={() =>
                          speakKanjiText(selectedKanji.character, ttsLocale, 0.8)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs hover:bg-[#6D28D9] disabled:opacity-40"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Pronounce Kanji
                      </button>
                    </div>

                    {/* Primary Identity Inputs */}
                    <div className="grid flex-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs font-extrabold text-slate-700">
                          Kanji Character *
                        </label>
                        <input
                          type="text"
                          value={selectedKanji.character}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, { character: e.target.value })
                          }
                          placeholder="日"
                          className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-center text-xl font-black text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>

                      <div className="sm:col-span-6">
                        <label className="mb-1 block text-xs font-extrabold text-slate-700">
                          Core Meaning (English / Native) *
                        </label>
                        <input
                          type="text"
                          value={selectedKanji.meaning}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, { meaning: e.target.value })
                          }
                          placeholder="e.g. Day, Sun, Japan (දිනය / ඉර)"
                          className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs font-extrabold text-slate-700">
                          Level Tag
                        </label>
                        <select
                          value={selectedKanji.levelTag}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, { levelTag: e.target.value })
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        >
                          {KANJI_LEVEL_TAGS.map((tag) => (
                            <option key={tag} value={tag}>
                              {tag}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-xs font-extrabold text-slate-700">
                          Stroke Count (画数)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={35}
                          value={selectedKanji.strokeCount}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, {
                              strokeCount: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-xs font-extrabold text-slate-700">
                          Radical (部首)
                        </label>
                        <input
                          type="text"
                          value={selectedKanji.radical}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, { radical: e.target.value })
                          }
                          placeholder="e.g. 日"
                          className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-xs font-extrabold text-slate-700">
                          Radical Meaning
                        </label>
                        <input
                          type="text"
                          value={selectedKanji.radicalMeaning}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, {
                              radicalMeaning: e.target.value,
                            })
                          }
                          placeholder="e.g. Sun / Day"
                          className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Quick Radical Picker Strip */}
                  <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Quick Radical:
                    </span>
                    {COMMON_RADICAL_PRESETS.map((rad) => (
                      <button
                        key={rad.radical}
                        type="button"
                        onClick={() =>
                          updateKanjiEntry(selectedKanji.id, {
                            radical: rad.radical,
                            radicalMeaning: rad.meaning,
                          })
                        }
                        className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 transition hover:bg-purple-100 hover:text-purple-900"
                        title={rad.meaning}
                      >
                        {rad.radical} ({rad.meaning})
                      </button>
                    ))}
                  </div>

                  {/* Readings: On'yomi & Kun'yomi with Live Audio Test */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-purple-200 bg-white p-3.5">
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-extrabold text-purple-900">
                          On&apos;yomi Reading (音読み • Katakana)
                        </label>
                        <button
                          type="button"
                          disabled={!selectedKanji.onyomi}
                          onClick={() => speakKanjiText(selectedKanji.onyomi, ttsLocale, 0.85)}
                          className="inline-flex items-center gap-1 rounded-lg bg-purple-100 px-2 py-0.5 text-[11px] font-extrabold text-purple-800 hover:bg-purple-200 disabled:opacity-40"
                        >
                          <Volume2 className="h-3 w-3" />
                          Listen
                        </button>
                      </div>
                      <input
                        type="text"
                        value={selectedKanji.onyomi}
                        onChange={(e) =>
                          updateKanjiEntry(selectedKanji.id, { onyomi: e.target.value })
                        }
                        placeholder="e.g. ニチ, ジツ (nichi, jitsu)"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED] focus:bg-white"
                      />
                    </div>

                    <div className="rounded-2xl border border-emerald-200 bg-white p-3.5">
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="text-xs font-extrabold text-emerald-900">
                          Kun&apos;yomi Reading (訓読み • Hiragana)
                        </label>
                        <button
                          type="button"
                          disabled={!selectedKanji.kunyomi}
                          onClick={() => speakKanjiText(selectedKanji.kunyomi, ttsLocale, 0.85)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-200 disabled:opacity-40"
                        >
                          <Volume2 className="h-3 w-3" />
                          Listen
                        </button>
                      </div>
                      <input
                        type="text"
                        value={selectedKanji.kunyomi}
                        onChange={(e) =>
                          updateKanjiEntry(selectedKanji.id, { kunyomi: e.target.value })
                        }
                        placeholder="e.g. ひ, -び, -か (hi, -bi, -ka)"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  {/* Visual Mnemonic & Stroke Order Guide */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                        Visual Memory Story / Mnemonic
                      </label>
                      <textarea
                        rows={2}
                        value={selectedKanji.mnemonic}
                        onChange={(e) =>
                          updateKanjiEntry(selectedKanji.id, { mnemonic: e.target.value })
                        }
                        placeholder="e.g. A window looking out at the bright sun with a horizon line across the middle."
                        className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#7C3AED]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                        <PenTool className="h-3.5 w-3.5 text-[#0B5FFF]" />
                        Stroke Order &amp; Writing Guide (書き順ヒント)
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-300 bg-white shadow-2xs">
                          <svg
                            viewBox="0 0 100 100"
                            className="pointer-events-none absolute inset-0 h-full w-full"
                            aria-hidden="true"
                          >
                            <line
                              x1="50"
                              y1="0"
                              x2="50"
                              y2="100"
                              stroke="#CBD5E1"
                              strokeWidth="1"
                              strokeDasharray="4 4"
                            />
                            <line
                              x1="0"
                              y1="50"
                              x2="100"
                              y2="50"
                              stroke="#CBD5E1"
                              strokeWidth="1"
                              strokeDasharray="4 4"
                            />
                          </svg>
                          <span className="relative text-5xl font-black text-slate-900 select-none">
                            {selectedKanji.character || '漢'}
                          </span>
                          <span className="absolute right-1 bottom-1 rounded bg-slate-900 px-1.5 py-0.5 text-[9px] font-extrabold text-[#ADFF2F]">
                            {selectedKanji.strokeCount || 1}画
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={selectedKanji.strokeOrderHint}
                          onChange={(e) =>
                            updateKanjiEntry(selectedKanji.id, {
                              strokeOrderHint: e.target.value,
                            })
                          }
                          placeholder="e.g. 1. Left vertical down → 2. Top-right corner down → 3. Middle bar → 4. Bottom close."
                          className="w-full flex-1 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#7C3AED]"
                        />
                      </div>

                      {/* Step-by-Step SVG Stroke Order Diagram (from strokePaths JSON or built-in N5 strokes) */}
                      {(() => {
                        const resolvedPaths = resolveKanjiStrokePaths(
                          selectedKanji.character,
                          selectedKanji.strokePaths,
                        );
                        return (
                          <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                            <div className="mb-2 flex items-center justify-between">
                              <span className="text-[11px] font-extrabold text-slate-700">
                                Step-by-Step SVG Stroke Order ({resolvedPaths.length} strokes)
                              </span>
                            </div>
                            {resolvedPaths.length > 0 && (
                              <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {resolvedPaths.map((_, stepIdx) => (
                                  <div
                                    key={stepIdx}
                                    className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs"
                                  >
                                    <svg viewBox="0 0 109 109" className="h-28 w-28">
                                      <line
                                        x1="54.5"
                                        y1="4"
                                        x2="54.5"
                                        y2="105"
                                        stroke="#E2E8F0"
                                        strokeWidth="1.5"
                                        strokeDasharray="4 4"
                                      />
                                      <line
                                        x1="4"
                                        y1="54.5"
                                        x2="105"
                                        y2="54.5"
                                        stroke="#E2E8F0"
                                        strokeWidth="1.5"
                                        strokeDasharray="4 4"
                                      />
                                      {resolvedPaths.map((d, gIdx) => (
                                        <path
                                          key={`g-${gIdx}`}
                                          d={d}
                                          fill="none"
                                          stroke="#E5E7EB"
                                          strokeWidth="6"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      ))}
                                      {resolvedPaths.slice(0, stepIdx + 1).map((d, sIdx) => (
                                        <path
                                          key={`s-${sIdx}`}
                                          d={d}
                                          fill="none"
                                          stroke={sIdx === stepIdx ? '#16A34A' : '#0F172A'}
                                          strokeWidth="6"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      ))}
                                    </svg>
                                    <span className="mt-1.5 text-xs font-bold text-slate-700">
                                      Stroke {stepIdx + 1}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <textarea
                              rows={2}
                              value={(selectedKanji.strokePaths ?? []).join('\n')}
                              onChange={(e) =>
                                updateKanjiEntry(selectedKanji.id, {
                                  strokePaths: e.target.value
                                    .split('\n')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              placeholder='Optional: Paste custom SVG path "d" strings (one per line) or import via JSON "strokePaths": ["M...", "M..."]'
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] text-slate-700 outline-none focus:border-[#7C3AED]"
                            />
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Compound Words / Jukugo Dynamic Table */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                          Compound Words / Jukugo (熟語・関連語彙)
                        </h3>
                        <p className="text-[11px] font-medium text-slate-500">
                          Real vocabulary words built with &ldquo;{selectedKanji.character || 'this Kanji'}&rdquo; so learners master both On&apos;yomi &amp; Kun&apos;yomi in context.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => addCompoundToSelected('Onyomi')}
                          className="inline-flex items-center gap-1 rounded-xl bg-purple-100 px-2.5 py-1.5 text-[11px] font-extrabold text-purple-800 hover:bg-purple-200"
                        >
                          <Plus className="h-3 w-3" />
                          On&apos;yomi Word
                        </button>
                        <button
                          type="button"
                          onClick={() => addCompoundToSelected('Kunyomi')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-100 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-200"
                        >
                          <Plus className="h-3 w-3" />
                          Kun&apos;yomi Word
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {(selectedKanji.compounds ?? []).map((cmp) => (
                        <div
                          key={cmp.id}
                          className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 sm:grid-cols-12 sm:items-center"
                        >
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={cmp.word}
                              onChange={(e) =>
                                updateCompoundOnSelected(cmp.id, { word: e.target.value })
                              }
                              placeholder="Word (e.g. 日本)"
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-black text-slate-900 outline-none focus:border-[#7C3AED]"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={cmp.reading}
                              onChange={(e) =>
                                updateCompoundOnSelected(cmp.id, { reading: e.target.value })
                              }
                              placeholder="Reading (にほん / nihon)"
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B5FFF] outline-none focus:border-[#7C3AED]"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={cmp.meaning}
                              onChange={(e) =>
                                updateCompoundOnSelected(cmp.id, { meaning: e.target.value })
                              }
                              placeholder="Meaning (Japan)"
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#7C3AED]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <select
                              value={cmp.readingType}
                              onChange={(e) =>
                                updateCompoundOnSelected(cmp.id, {
                                  readingType: e.target.value as KanjiReadingUsageType,
                                })
                              }
                              className={`w-full rounded-lg px-2 py-1.5 text-[11px] font-extrabold outline-none ${getReadingUsageBadgeStyle(
                                cmp.readingType,
                              )}`}
                            >
                              <option value="Onyomi">On&apos;yomi</option>
                              <option value="Kunyomi">Kun&apos;yomi</option>
                              <option value="Special">Special</option>
                            </select>
                          </div>
                          <div className="flex items-center justify-end gap-1 sm:col-span-1">
                            <button
                              type="button"
                              disabled={!cmp.word}
                              onClick={() => speakKanjiText(cmp.word, ttsLocale, 0.85)}
                              className="rounded-lg p-1.5 text-purple-700 hover:bg-purple-100 disabled:opacity-30"
                              title="Pronounce word"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeCompoundOnSelected(cmp.id)}
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                              title="Delete compound word"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Contextual Example Sentence */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs font-black uppercase tracking-wider text-slate-800">
                        Contextual Example Sentence (例文)
                      </label>
                      <button
                        type="button"
                        disabled={!selectedKanji.exampleSentence}
                        onClick={() =>
                          speakKanjiText(selectedKanji.exampleSentence, ttsLocale, 0.85)
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-800 hover:bg-slate-200 disabled:opacity-40"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#7C3AED]" />
                        Listen Sentence
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={selectedKanji.exampleSentence}
                        onChange={(e) =>
                          updateKanjiEntry(selectedKanji.id, {
                            exampleSentence: e.target.value,
                          })
                        }
                        placeholder="Japanese (e.g. 毎日 日本語を べんきょうします。)"
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED] focus:bg-white"
                      />
                      <input
                        type="text"
                        value={selectedKanji.exampleReading}
                        onChange={(e) =>
                          updateKanjiEntry(selectedKanji.id, {
                            exampleReading: e.target.value,
                          })
                        }
                        placeholder="Reading (まいにち にほんごを...)"
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B5FFF] outline-none focus:border-[#7C3AED] focus:bg-white"
                      />
                      <input
                        type="text"
                        value={selectedKanji.exampleMeaning}
                        onChange={(e) =>
                          updateKanjiEntry(selectedKanji.id, {
                            exampleMeaning: e.target.value,
                          })
                        }
                        placeholder="Translation (I study Japanese every day.)"
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#7C3AED] focus:bg-white"
                      />
                    </div>

                    {(selectedKanji.extraExamples ?? []).map((ex, idx) => (
                      <div key={idx} className="mt-2.5 grid gap-2.5 border-t border-slate-100 pt-2.5 sm:grid-cols-3">
                        <input
                          type="text"
                          value={ex.sentence}
                          onChange={(e) => {
                            const next = [...(selectedKanji.extraExamples ?? [])];
                            next[idx] = { ...ex, sentence: e.target.value };
                            updateKanjiEntry(selectedKanji.id, { extraExamples: next });
                          }}
                          placeholder={`Example ${idx + 2} (Japanese)`}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#7C3AED] focus:bg-white"
                        />
                        <input
                          type="text"
                          value={ex.reading}
                          onChange={(e) => {
                            const next = [...(selectedKanji.extraExamples ?? [])];
                            next[idx] = { ...ex, reading: e.target.value };
                            updateKanjiEntry(selectedKanji.id, { extraExamples: next });
                          }}
                          placeholder={`Example ${idx + 2} (Reading)`}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B5FFF] outline-none focus:border-[#7C3AED] focus:bg-white"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={ex.meaning}
                            onChange={(e) => {
                              const next = [...(selectedKanji.extraExamples ?? [])];
                              next[idx] = { ...ex, meaning: e.target.value };
                              updateKanjiEntry(selectedKanji.id, { extraExamples: next });
                            }}
                            placeholder={`Example ${idx + 2} (Meaning)`}
                            className="w-full flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-[#7C3AED] focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (selectedKanji.extraExamples ?? []).filter((_, i) => i !== idx);
                              updateKanjiEntry(selectedKanji.id, { extraExamples: next });
                            }}
                            className="rounded-lg bg-rose-50 px-2 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}

                    {(selectedKanji.extraExamples ?? []).length < 4 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = [
                            ...(selectedKanji.extraExamples ?? []),
                            { sentence: '', reading: '', meaning: '' },
                          ];
                          updateKanjiEntry(selectedKanji.id, { extraExamples: next });
                        }}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-extrabold text-slate-800 hover:bg-slate-200"
                      >
                        + Add Example ({(selectedKanji.extraExamples ?? []).length + 1}/5)
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {jsonCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="kanji-json-code-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="kanji-json-code-title" className="text-sm font-extrabold text-slate-900">
                  JSON code
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {importFileName && importFileName !== 'JSON code'
                    ? `Uploaded file: ${importFileName}. Review the JSON code here, edit it if needed, then Save and Run.`
                    : 'Paste the full Kanji JSON, then Save and Run. The Kanji bank is created automatically for the selected country and course.'}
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
              placeholder='Paste JSON here, for example { "chapters": [ ... ] }'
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
                onClick={() => setJsonCodeText(JSON.stringify(SAMPLE_KANJI_JSON, null, 2))}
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
