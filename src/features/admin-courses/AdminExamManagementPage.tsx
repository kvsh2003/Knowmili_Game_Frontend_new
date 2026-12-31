import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  Download,
  Edit3,
  ExternalLink,
  Headphones,
  Layers,
  ListChecks,
  Plus,
  Puzzle,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { JsonFileFormatButton } from '@/components/admin/JsonFileFormatButton';
import { env } from '@/config/env';
import {
  SAMPLE_EXAM_QUESTIONS_JSON,
  downloadSampleExamQuestionsJson,
  parseExamQuestionsJson,
} from './adminExamQuestionImport';
import { EXAM_QUESTIONS_JSON_FORMAT } from './adminJsonFileFormats';

type QuestionStructure =
  | 'MULTIPLE_CHOICE'
  | 'LISTENING'
  | 'SENTENCE_BUILDER'
  | 'FILL_BLANK'
  | 'MATCHING_PAIRS'
  | 'TRUE_FALSE';

interface MatchingPair {
  left: string;
  right: string;
}

interface ExamQuestion {
  id: string;
  structure: QuestionStructure;
  prompt: string;
  japaneseText?: string;
  audioText?: string;
  options: string[];
  correctOptionIndex: number;
  wordTiles: string[];
  correctSentenceOrder: string[];
  pairs: MatchingPair[];
  correctBoolean: boolean;
  explanation?: string;
  explanationFontSize?: number;
  theory?: unknown;
}

interface SubCategoryOption {
  id: string;
  title: string;
  badgeLabel: string;
  categoryId: string;
  categoryPageRoute: string;
  categoryHeading: string;
  examPath: string;
  accentColor: string;
}

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
  status: string;
}

interface CountryOption {
  id: string;
  code: string;
  name: string;
  flagEmoji?: string;
  status: string;
  displayOrder?: number;
}

interface CategoryPageRecord {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{
    id: string;
    title: string;
    badgeLabel: string;
    ctaLink?: string;
    accentColor: string;
  }>;
}

interface ExamLevelRecord {
  id?: string;
  subCategoryId: string;
  subCategoryTitle: string;
  categoryPageRoute: string;
  levelNumber: number;
  levelTitle: string;
  xpReward: number;
  questions: ExamQuestion[];
  status: string;
}

const STRUCTURE_META: Array<{
  value: QuestionStructure;
  label: string;
  hint: string;
}> = [
  { value: 'MULTIPLE_CHOICE', label: 'Grammar / Choice', hint: 'Select the right answer' },
  { value: 'LISTENING', label: 'Listening', hint: 'Audio prompt + tap answer' },
  { value: 'SENTENCE_BUILDER', label: 'Word Tiles', hint: 'Tap tiles in correct order' },
  { value: 'FILL_BLANK', label: 'Fill Blank', hint: 'Complete ___ in sentence' },
  { value: 'MATCHING_PAIRS', label: 'Match Pairs', hint: 'Match Japanese & meaning' },
  { value: 'TRUE_FALSE', label: 'True / False', hint: 'Quick binary check' },
];

const EXPLANATION_FONT_SIZE_PRESETS = [12, 14, 16, 18, 20, 24] as const;

const EMPTY_QUESTION: Omit<ExamQuestion, 'id'> = {
  structure: 'MULTIPLE_CHOICE',
  prompt: '',
  japaneseText: '',
  audioText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  wordTiles: [],
  correctSentenceOrder: [],
  pairs: [
    { left: '', right: '' },
    { left: '', right: '' },
  ],
  correctBoolean: true,
  explanation: '',
  explanationFontSize: 14,
};

function speakJapanese(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

export function AdminExamManagementPage() {
  const queryClient = useQueryClient();

  const { data: countries = [] } = useQuery<CountryOption[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryOption[];
    },
  });

  const { data: courseCategories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageRecord[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageRecord[];
    },
  });

  const { data: examLevels = [] } = useQuery<ExamLevelRecord[]>({
    queryKey: ['admin-exam-levels'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`);
      if (!res.ok) throw new Error('Failed to load exam levels');
      return (await res.json()) as ExamLevelRecord[];
    },
  });

  const publishedCountries = useMemo(
    () =>
      countries
        .filter((country) => String(country.status ?? '').toUpperCase() === 'PUBLISHED')
        .slice()
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name)),
    [countries],
  );

  const publishedCategories = useMemo(
    () =>
      courseCategories.filter((category) => String(category.status ?? '').toUpperCase() === 'PUBLISHED'),
    [courseCategories],
  );

  const subCategoryOptions = useMemo<SubCategoryOption[]>(() => {
    const list: SubCategoryOption[] = [];
    for (const category of publishedCategories) {
      const targetRoute = normalizeRoute(category.ctaLink);
      const matchedPage = categoryPages.find(
        (page) =>
          page.categoryId === category.id ||
          (targetRoute && normalizeRoute(page.targetRoute) === targetRoute),
      );
      for (const sub of matchedPage?.subCategories ?? []) {
        const examPath =
          sub.ctaLink && sub.ctaLink !== '/play/lesson-1' ? sub.ctaLink : `/exam/${sub.id}`;
        list.push({
          id: sub.id,
          title: sub.title,
          badgeLabel: sub.badgeLabel,
          categoryId: category.id,
          categoryPageRoute: matchedPage?.targetRoute || category.ctaLink || '',
          categoryHeading: matchedPage?.heading || category.title,
          examPath,
          accentColor: sub.accentColor || '#000000',
        });
      }
    }
    return list;
  }, [categoryPages, publishedCategories]);

  const [selectedCountryCode, setSelectedCountryCode] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSubCatId, setSelectedSubCatId] = useState('');
  const [levelNumber, setLevelNumber] = useState(1);
  const [levelTitle, setLevelTitle] = useState('Level 1');
  const [xpReward, setXpReward] = useState(15);
  const [status, setStatus] = useState('PUBLISHED');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);

  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [pendingDeleteLevel, setPendingDeleteLevel] = useState<{ id: string; levelNumber: number } | null>(null);
  const [draftQ, setDraftQ] = useState<Omit<ExamQuestion, 'id'>>(EMPTY_QUESTION);
  const [tilesInput, setTilesInput] = useState('');
  const [distractorInput, setDistractorInput] = useState('');

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importReplaceExisting, setImportReplaceExisting] = useState(false);
  const [importPending, setImportPending] = useState(false);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [jsonCodeOpen, setJsonCodeOpen] = useState(false);
  const [jsonCodeText, setJsonCodeText] = useState('');
  const [jsonCodeErrors, setJsonCodeErrors] = useState<string[]>([]);
  const [drivePath, setDrivePath] = useState('');
  const [savedDrivePath, setSavedDrivePath] = useState('');
  const [drivePathEditing, setDrivePathEditing] = useState(true);
  const [jsonSaveFileName, setJsonSaveFileName] = useState('');
  const [driveSavePending, setDriveSavePending] = useState(false);

  // Interactive preview state per question id
  const [previewSelected, setPreviewSelected] = useState<Record<string, number | boolean>>({});
  const [previewTiles, setPreviewTiles] = useState<Record<string, string[]>>({});
  const [previewChecked, setPreviewChecked] = useState<Record<string, boolean>>({});

  const selectedCountry = useMemo(
    () =>
      publishedCountries.find(
        (country) => country.code.toUpperCase() === selectedCountryCode.toUpperCase(),
      ) ?? null,
    [publishedCountries, selectedCountryCode],
  );

  const categoriesForCountry = useMemo(
    () =>
      publishedCategories.filter(
        (category) =>
          String(category.countryCode ?? 'JP').toUpperCase() === selectedCountryCode.toUpperCase(),
      ),
    [publishedCategories, selectedCountryCode],
  );

  const selectedCategory = useMemo(
    () => categoriesForCountry.find((category) => category.id === selectedCategoryId) ?? null,
    [categoriesForCountry, selectedCategoryId],
  );

  const subCategoriesForCategory = useMemo(
    () => subCategoryOptions.filter((sub) => sub.categoryId === selectedCategoryId),
    [selectedCategoryId, subCategoryOptions],
  );

  const selectedSubCat = useMemo(
    () => subCategoriesForCategory.find((s) => s.id === selectedSubCatId) ?? null,
    [selectedSubCatId, subCategoriesForCategory],
  );

  const levelsForSubCat = useMemo(
    () =>
      examLevels
        .filter((e) => e.subCategoryId === selectedSubCatId)
        .sort((a, b) => a.levelNumber - b.levelNumber),
    [examLevels, selectedSubCatId],
  );

  const loadLevelIntoEditor = (level: ExamLevelRecord) => {
    setLevelNumber(level.levelNumber);
    setLevelTitle(level.levelTitle);
    setXpReward(level.xpReward ?? 15);
    setStatus(level.status ?? 'PUBLISHED');
    setQuestions(level.questions ?? []);
    setEditingQuestionId(null);
    setDraftQ(EMPTY_QUESTION);
    setTilesInput('');
    setDistractorInput('');
    setSavedNotice(null);
    setSaveError(null);
  };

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

  const resetEditorForEmptySelection = () => {
    setSelectedSubCatId('');
    setLevelNumber(1);
    setLevelTitle('Level 1');
    setXpReward(15);
    setStatus('PUBLISHED');
    setQuestions([]);
    setEditingQuestionId(null);
    setDraftQ(EMPTY_QUESTION);
    setTilesInput('');
    setDistractorInput('');
  };

  const handleSelectCountry = (countryCode: string) => {
    setSelectedCountryCode(countryCode);
    setSelectedCategoryId('');
    setSavedNotice(null);
    setSaveError(null);
    resetEditorForEmptySelection();
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setSavedNotice(null);
    setSaveError(null);
    resetEditorForEmptySelection();
  };

  const handleSelectSubCategory = (subId: string) => {
    setSelectedSubCatId(subId);
    setSavedNotice(null);
    setSaveError(null);
    setEditingQuestionId(null);
    setDraftQ(EMPTY_QUESTION);
    if (!subId) {
      resetEditorForEmptySelection();
      return;
    }
    const sub = subCategoriesForCategory.find((s) => s.id === subId);
    const matching = examLevels
      .filter((e) => e.subCategoryId === subId)
      .sort((a, b) => a.levelNumber - b.levelNumber);
    if (matching[0]) {
      loadLevelIntoEditor(matching[0]);
    } else {
      setLevelNumber(1);
      setLevelTitle(sub ? `${sub.title} — Level 1` : 'Level 1');
      setXpReward(15);
      setStatus('PUBLISHED');
      setQuestions([]);
    }
  };

  const handleLevelNumberChange = (rawNum: number) => {
    const nextNum = Math.max(1, rawNum || 1);
    const existing = levelsForSubCat.find((lvl) => lvl.levelNumber === nextNum);
    if (existing) {
      loadLevelIntoEditor(existing);
      return;
    }
    setLevelNumber(nextNum);
    setLevelTitle(
      selectedSubCat ? `${selectedSubCat.title} — Level ${nextNum}` : `Level ${nextNum}`,
    );
    setXpReward(15);
    setStatus('PUBLISHED');
    setQuestions([]);
    setEditingQuestionId(null);
    setDraftQ(EMPTY_QUESTION);
    setTilesInput('');
    setDistractorInput('');
    setSavedNotice(null);
    setSaveError(null);
  };

  const handleNewLevel = () => {
    const maxLevel = levelsForSubCat.reduce((acc, item) => Math.max(acc, item.levelNumber), 0);
    handleLevelNumberChange(maxLevel + 1);
  };

  const persistExamLevel = async (nextQuestions: ExamQuestion[]) => {
    if (!selectedCountry) {
      setSaveError('Please select a Country first.');
      return null;
    }
    if (!selectedCategory) {
      setSaveError('Please select a Course Category first.');
      return null;
    }
    if (!selectedSubCat) {
      setSaveError('Please select a Sub-Category Card first.');
      return null;
    }
    setSaveError(null);
    const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subCategoryId: selectedSubCat.id,
        subCategoryTitle: selectedSubCat.title,
        categoryPageRoute: selectedSubCat.categoryPageRoute,
        examPath: selectedSubCat.examPath,
        levelNumber,
        levelTitle: levelTitle.trim() || `Level ${levelNumber}`,
        xpReward,
        questions: nextQuestions,
        status,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const msg = text || `Failed to save exam level (HTTP ${res.status})`;
      setSaveError(msg);
      throw new Error(msg);
    }
    const saved = (await res.json()) as ExamLevelRecord;
    setSavedNotice(
      `Saved ${selectedSubCat.title} — Level ${levelNumber} (${nextQuestions.length} questions)`,
    );
    await queryClient.invalidateQueries({ queryKey: ['admin-exam-levels'] });
    await queryClient.invalidateQueries({ queryKey: ['catalog-exam-levels'] });
    return saved;
  };

  const saveLevelMutation = useMutation({
    mutationFn: async () => persistExamLevel(questions),
  });

  const deleteLevelMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete exam level');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-exam-levels'] });
      handleNewLevel();
    },
  });

  const saveQuestion = () => {
    if (!draftQ.prompt.trim()) {
      setSaveError('Please enter a question prompt.');
      return;
    }
    const orderedTiles = tilesInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const distractors = distractorInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const trimmedOptions = draftQ.options.map((o) => o.trim());
    const chosenText = trimmedOptions[draftQ.correctOptionIndex] ?? '';
    const nonEmptyOptions = trimmedOptions.filter((o) => o.length > 0);
    const adjustedCorrectIdx = Math.max(0, nonEmptyOptions.indexOf(chosenText));

    const allTiles = [...orderedTiles, ...distractors];
    for (let i = allTiles.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = allTiles[i];
      allTiles[i] = allTiles[j] ?? '';
      allTiles[j] = tmp ?? '';
    }
    if (
      allTiles.length > 1 &&
      allTiles.every((val, idx) => val === [...orderedTiles, ...distractors][idx])
    ) {
      const first = allTiles.shift();
      if (first !== undefined) allTiles.push(first);
    }

    const prepared: ExamQuestion = {
      ...draftQ,
      id: editingQuestionId ?? `q-${Date.now()}`,
      options: nonEmptyOptions,
      correctOptionIndex: adjustedCorrectIdx,
      correctSentenceOrder: orderedTiles,
      wordTiles: allTiles,
      pairs: draftQ.pairs.filter((p) => p.left.trim() || p.right.trim()),
      explanationFontSize: Math.min(
        40,
        Math.max(10, Number(draftQ.explanationFontSize) || 14),
      ),
    };

    const next = editingQuestionId
      ? questions.map((item) =>
          item.id === editingQuestionId ? { ...item, ...prepared } : item,
        )
      : [...questions, prepared];

    setQuestions(next);
    setEditingQuestionId(null);
    setDraftQ({ ...EMPTY_QUESTION, structure: draftQ.structure });
    setTilesInput('');
    setDistractorInput('');
    void persistExamLevel(next).catch(() => undefined);
  };

  const startEditQuestion = (q: ExamQuestion) => {
    setEditingQuestionId(q.id);
    const paddedOptions = [...(q.options ?? [])];
    while (paddedOptions.length < 4) paddedOptions.push('');
    setDraftQ({
      structure: q.structure,
      prompt: q.prompt,
      japaneseText: q.japaneseText ?? '',
      audioText: q.audioText ?? '',
      options: paddedOptions,
      correctOptionIndex: q.correctOptionIndex ?? 0,
      wordTiles: q.wordTiles ?? [],
      correctSentenceOrder: q.correctSentenceOrder ?? [],
      pairs: q.pairs?.length
        ? q.pairs
        : [
            { left: '', right: '' },
            { left: '', right: '' },
          ],
      correctBoolean: q.correctBoolean ?? true,
      explanation: q.explanation ?? '',
      explanationFontSize: Math.min(40, Math.max(10, Number(q.explanationFontSize) || 14)),
    });
    const order = q.correctSentenceOrder ?? [];
    const extras = (q.wordTiles ?? []).filter((t) => !order.includes(t));
    setTilesInput(order.join(', '));
    setDistractorInput(extras.join(', '));
  };

  const deleteQuestion = async (qId: string) => {
    if (editingQuestionId === qId) {
      setEditingQuestionId(null);
      setDraftQ(EMPTY_QUESTION);
    }
    const next = questions.filter((item) => item.id !== qId);
    setQuestions(next);
    await persistExamLevel(next).catch(() => undefined);
  };

  const moveQuestion = (idx: number, delta: -1 | 1) => {
    const next = [...questions];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(idx, 1);
    if (item) next.splice(target, 0, item);
    setQuestions(next);
    void persistExamLevel(next).catch(() => undefined);
  };

  const applyImportedQuestionsJson = async (text: string, sourceLabel: string) => {
    if (!selectedSubCat) {
      setSaveError('Please select a Sub-Category Card first.');
      return false;
    }
    setImportFileName(sourceLabel);
    setImportErrors([]);
    setJsonCodeErrors([]);
    setSaveError(null);
    setSavedNotice(null);
    setImportPending(true);
    try {
      const parsed = parseExamQuestionsJson(text);
      if (parsed.errors.length > 0) {
        setImportErrors(parsed.errors.slice(0, 20));
        setJsonCodeErrors(parsed.errors.slice(0, 20));
        setSaveError(
          parsed.errors.length > 20
            ? `JSON import failed with ${parsed.errors.length} issues. Fix the JSON and try again.`
            : 'JSON import failed. Fix the listed issues and try again.',
        );
        return false;
      }
      const imported = parsed.questions as ExamQuestion[];
      const next = importReplaceExisting ? imported : [...questions, ...imported];
      setQuestions(next);
      setEditingQuestionId(null);
      setDraftQ(EMPTY_QUESTION);
      setTilesInput('');
      setDistractorInput('');
      await persistExamLevel(next);
      const driveNotice = await saveImportedJsonToDrive(text, sourceLabel);
      setSavedNotice(
        `Imported ${imported.length} question${imported.length === 1 ? '' : 's'} from ${sourceLabel}. Level ${levelNumber} now has ${next.length} question${next.length === 1 ? '' : 's'}.${driveNotice}`,
      );
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not import that JSON.');
      return false;
    } finally {
      setImportPending(false);
    }
  };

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
      setSaveError('Please enter a Google Drive path.');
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
      setSaveError(error instanceof Error ? error.message : 'Could not save the Google Drive path.');
      return false;
    } finally {
      setDriveSavePending(false);
    }
  };

  const saveImportedJsonToDrive = async (text: string, sourceLabel: string) => {
    const nextPath = (drivePathEditing ? drivePath : savedDrivePath || drivePath).trim();
    const fileName =
      jsonSaveFileName.trim() ||
      (sourceLabel.toLowerCase().endsWith('.json') ? sourceLabel : `${sourceLabel || 'exam-questions'}.json`);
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
      const data = (await res.json()) as { fileName?: string; savedTo?: string; drivePath?: string };
      if (data.drivePath) {
        setSavedDrivePath(data.drivePath);
        setDrivePath(data.drivePath);
        setDrivePathEditing(false);
      }
      return ` JSON saved as ${data.fileName ?? fileName}.`;
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Questions were imported, but the JSON file could not be saved to Google Drive.',
      );
      return ' JSON file was not saved to Google Drive.';
    }
  };

  const handleImportQuestionsFile = async (file: File | undefined) => {
    if (!file) return;
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(file.name);
    const text = await file.text();
    setImportFileName(file.name);
    setJsonCodeText(formatJsonForView(text));
    setJsonCodeErrors([]);
    setImportErrors([]);
    setSaveError(null);
    setJsonCodeOpen(true);
    setSavedNotice(
      `Loaded ${file.name}. Review the JSON if needed, then click Save and Run to import.`,
    );
  };

  const openJsonCodeModal = () => {
    if (!selectedSubCat) {
      setSaveError('Please select a Sub-Category Card first.');
      return;
    }
    setJsonCodeErrors([]);
    setJsonCodeOpen(true);
  };

  const handleRunJsonCode = async () => {
    const ok = await applyImportedQuestionsJson(
      jsonCodeText,
      importFileName && importFileName !== 'JSON code' ? importFileName : 'JSON code',
    );
    if (ok) setJsonCodeOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Exam Management</h1>
          <p className="text-sm text-slate-500">
            Select a Country, then a Course Category and Sub-Category, choose a Level, then add
            questions one by one, upload a JSON file, or paste JSON code to create the full question
            set.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedSubCat && (
            <Link
              to={selectedSubCat.examPath}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl  -slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 hover: hover:text-[#000000]"
            >
              <span>Open Exam Page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
          <Button
            onClick={() => saveLevelMutation.mutate()}
            disabled={saveLevelMutation.isPending || !selectedSubCat}
            className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveLevelMutation.isPending ? 'Saving Exam Level...' : 'Save Exam Level'}
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-2xl  -emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {saveError && (
        <div className="rounded-2xl  -rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      {/* Step 1: Select Sub-Category & Level */}
      <div className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            1. Select Country, Course Category, Sub-Category &amp; Exam Level
          </h2>
          {selectedSubCat && (
            <button
              type="button"
              onClick={handleNewLevel}
              className="inline-flex items-center gap-1 rounded-xl  /30 bg-[#F6FDE8] px-3 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#ADFF2F]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Level
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-xs font-bold text-slate-700">Country</label>
            <select
              value={selectedCountryCode}
              onChange={(e) => handleSelectCountry(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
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

          {selectedCountry && (
            <div className="lg:col-span-2">
              <label className="text-xs font-bold text-slate-700">Course Category</label>
              <select
                value={selectedCategoryId}
                onChange={(e) => handleSelectCategory(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select Course Category --</option>
                {categoriesForCountry.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.title}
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

          {selectedCategory && (
            <div className="lg:col-span-2">
              <label className="text-xs font-bold text-slate-700">Sub-Category Card</label>
              <select
                value={selectedSubCatId}
                onChange={(e) => handleSelectSubCategory(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select Sub-Category Card --</option>
                {subCategoriesForCategory.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title}
                  </option>
                ))}
              </select>
              {subCategoriesForCategory.length === 0 && (
                <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                  No sub-categories in this course category yet.
                </p>
              )}
              {selectedSubCat && (
                <p className="mt-1.5 text-[11px] font-mono text-[#000000]">
                  Sub-Category Exam Path: <span className="font-bold">{selectedSubCat.examPath}</span>
                </p>
              )}
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700">Level Number</label>
            <input
              type="number"
              min={1}
              value={levelNumber}
              onChange={(e) => handleLevelNumberChange(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Level Title</label>
            <input
              value={levelTitle}
              onChange={(e) => setLevelTitle(e.target.value)}
              placeholder="Level 1 — Core Grammar"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700">XP</label>
              <input
                type="number"
                min={1}
                value={xpReward}
                onChange={(e) => setXpReward(Math.max(1, Number(e.target.value) || 15))}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl  -slate-200 px-2 text-xs font-semibold"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>
        </div>

        {/* Saved Levels Pills */}
        {levelsForSubCat.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Saved Levels:
            </span>
            {levelsForSubCat.map((lvl, idx) => {
              const active = lvl.levelNumber === levelNumber;
              const moveLevelOrder = async (delta: -1 | 1) => {
                const target = idx + delta;
                if (target < 0 || target >= levelsForSubCat.length) return;
                const reordered = [...levelsForSubCat];
                const [moved] = reordered.splice(idx, 1);
                if (!moved) return;
                reordered.splice(target, 0, moved);
                const updatedMap = new Map(
                  reordered.map((item, i) => [item.id ?? String(item.levelNumber), i + 1]),
                );
                queryClient.setQueryData<ExamLevelRecord[]>(['admin-exam-levels'], (prev = []) =>
                  prev
                    .map((p) => {
                      const nextNum = updatedMap.get(p.id ?? String(p.levelNumber));
                      return nextNum !== undefined ? { ...p, levelNumber: nextNum } : p;
                    })
                    .sort((a, b) => a.levelNumber - b.levelNumber),
                );
                if (lvl.id === moved.id) {
                  setLevelNumber(target + 1);
                }
                for (let i = 0; i < reordered.length; i++) {
                  const item = reordered[i]!;
                  const nextNum = i + 1;
                  if (item.levelNumber !== nextNum && item.id) {
                    await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ...item, levelNumber: nextNum }),
                    }).catch(() => undefined);
                  }
                }
                void queryClient.invalidateQueries({ queryKey: ['admin-exam-levels'] });
              };
              return (
                <div
                  key={lvl.id ?? lvl.levelNumber}
                  className={`group relative inline-flex items-center gap-1.5 rounded-full  px-3 py-1 text-xs font-bold transition ${
                    active
                      ? ' bg-[#ADFF2F] text-[#000000]'
                      : '-slate-200 bg-slate-50 text-slate-700 hover:'
                  }`}
                >
                  {/* Hover / Touch Summary Chat-Box */}
                  <div className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 hidden w-64 -translate-x-1/2 rounded-2xl border border-slate-200 bg-slate-950 p-3 text-left text-[11px] text-white shadow-xl group-hover:block">
                    <p className="font-black text-[#ADFF2F]">
                      Level {lvl.levelNumber}: {lvl.levelTitle || 'Untitled'}
                    </p>
                    <p className="mt-0.5 text-[10px] font-semibold text-slate-300">
                      {lvl.questions?.length ?? 0} Questions · +{lvl.xpReward ?? 15} XP
                    </p>
                    {(lvl.questions ?? []).length > 0 && (
                      <ul className="mt-1.5 space-y-1 border-t border-white/10 pt-1.5 text-[10px] text-slate-200">
                        {(lvl.questions ?? []).slice(0, 3).map((q, qIdx) => (
                          <li key={q.id ?? qIdx} className="truncate">
                            {qIdx + 1}. {q.prompt}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void moveLevelOrder(-1)}
                    className="rounded px-0.5 text-slate-500 hover:text-black disabled:opacity-30"
                    title="Move Left"
                  >
                    ←
                  </button>
                  <button type="button" onClick={() => loadLevelIntoEditor(lvl)}>
                    Level {lvl.levelNumber} ({lvl.questions?.length ?? 0} Qs)
                  </button>
                  <button
                    type="button"
                    disabled={idx === levelsForSubCat.length - 1}
                    onClick={() => void moveLevelOrder(1)}
                    className="rounded px-0.5 text-slate-500 hover:text-black disabled:opacity-30"
                    title="Move Right"
                  >
                    →
                  </button>
                  {lvl.id && (
                    <button
                      type="button"
                      onClick={() =>
                        lvl.id &&
                        setPendingDeleteLevel({ id: lvl.id, levelNumber: lvl.levelNumber })
                      }
                      className="text-rose-500 hover:text-rose-700"
                      aria-label={`Delete Level ${lvl.levelNumber}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bulk JSON import */}
      <div className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              Bulk Import Questions from JSON
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload a JSON file or paste JSON code to create a full question set at once, including
              answers, the correct answer, and the explanation. You can still add questions one by
              one below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openJsonCodeModal}
              disabled={!selectedSubCat || importPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Code2 className="h-3.5 w-3.5" />
              JSON code
            </button>
            <button
              type="button"
              onClick={() => downloadSampleExamQuestionsJson()}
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
              placeholder="SSW_Logistics_Warehouse_Unit01_Level01.json"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-black"
            />
            <p className="mt-1 text-[11px] font-semibold text-slate-500">
              The uploaded JSON is saved to the Drive path with this file name.
            </p>
          </label>
        </div>

        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="block">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">JSON file</span>
              <JsonFileFormatButton
                title="Exam questions JSON file format"
                hint="Copy this format, fill in your questions, then upload the JSON file."
                formatJson={EXAM_QUESTIONS_JSON_FORMAT}
              />
            </div>
            <input
              type="file"
              accept=".json,application/json"
              disabled={!selectedSubCat || importPending}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                void handleImportQuestionsFile(file);
              }}
              className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#ADFF2F]"
            />
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={importReplaceExisting}
              onChange={(event) => setImportReplaceExisting(event.target.checked)}
            />
            Replace current level questions
          </label>
        </div>

        <p className="text-[11px] font-semibold text-slate-500">
          Supports Grammar / Choice, Listening, Fill Blank, Word Tiles, Match Pairs, and True /
          False. {importFileName ? `Last file: ${importFileName}.` : 'A file can contain 100 questions or more.'}
          {importPending ? ' Importing…' : ''}
        </p>

        {importErrors.length > 0 && (
          <ul className="space-y-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700">
            {importErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        )}

        <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <p className="font-extrabold text-slate-700">JSON shape</p>
          <p className="mt-1">
            Use an array, or {'{ "questions": [ ... ] }'}. Each question needs a prompt, the
            answers for that type, the correct answer, and an explanation.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
          <Upload className="h-3.5 w-3.5" />
          Import saves the full set to this exam level automatically. After a file upload, open JSON
          code to view the uploaded JSON.
        </div>
      </div>

      {jsonCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="json-code-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="json-code-title" className="text-sm font-extrabold text-slate-900">
                  JSON code
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {importFileName && importFileName !== 'JSON code'
                    ? `Uploaded file: ${importFileName}. Review the JSON code here, edit it if needed, then Save and Run for Level ${levelNumber}.`
                    : `Paste the full JSON for this exam level, then Save and Run. The question set is created automatically for Level ${levelNumber}.`}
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
              placeholder='Paste JSON here, for example { "questions": [ ... ] }'
              spellCheck={false}
              className="mt-4 min-h-[320px] max-h-[50vh] w-full flex-1 resize-y overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs text-slate-800 outline-none focus:border-black"
            />
            <p className="mt-2 text-[11px] font-semibold text-slate-500">
              {jsonCodeText.trim()
                ? `Loaded ${jsonCodeText.length.toLocaleString()} characters. You can review this JSON code, then Save and Run.`
                : 'Paste the complete JSON, or upload a JSON file to view its code here.'}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={importReplaceExisting}
                  onChange={(event) => setImportReplaceExisting(event.target.checked)}
                />
                Replace current level questions
              </label>
              <button
                type="button"
                onClick={() => setJsonCodeText(JSON.stringify(SAMPLE_EXAM_QUESTIONS_JSON, null, 2))}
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {importPending ? 'Running…' : 'Save and Run'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Question Builder & Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Manual Question Builder */}
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              {editingQuestionId ? '2. Edit Question' : '2. Add Question'}
            </h2>
            {editingQuestionId && (
              <button
                type="button"
                onClick={() => {
                  setEditingQuestionId(null);
                  setDraftQ(EMPTY_QUESTION);
                  setTilesInput('');
                  setDistractorInput('');
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>

          {/* Structure Selector */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STRUCTURE_META.map((item) => {
              const selected = draftQ.structure === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setDraftQ({ ...draftQ, structure: item.value })}
                  className={`rounded-xl  p-2.5 text-left transition ${
                    selected
                      ? ' bg-[#F6FDE8] text-[#000000]'
                      : '-slate-200 bg-white text-slate-700 hover:-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{item.label}</div>
                  <div className="text-[10px] text-slate-500">{item.hint}</div>
                </button>
              );
            })}
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Question Prompt</label>
            <input
              value={draftQ.prompt}
              onChange={(e) => setDraftQ({ ...draftQ, prompt: e.target.value })}
              placeholder={
                draftQ.structure === 'LISTENING'
                  ? 'Listen and select what you hear'
                  : 'Choose the correct particle for this sentence'
              }
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">
              Japanese Sentence / Display Text (optional)
            </label>
            <input
              value={draftQ.japaneseText ?? ''}
              onChange={(e) => setDraftQ({ ...draftQ, japaneseText: e.target.value })}
              placeholder="わたし（　）学生です。"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          {draftQ.structure === 'LISTENING' && (
            <div className="rounded-xl  -black/10 bg-[#F6FDE8] p-3 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#000000]">
                <Headphones className="h-3.5 w-3.5" />
                Spoken Japanese Audio Text
              </label>
              <div className="flex gap-2">
                <input
                  value={draftQ.audioText ?? ''}
                  onChange={(e) => setDraftQ({ ...draftQ, audioText: e.target.value })}
                  placeholder="おはようございます"
                  className="h-9 flex-1 rounded-xl  -slate-200 bg-white px-3 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => speakJapanese(draftQ.audioText || draftQ.japaneseText || '')}
                  className="h-9 rounded-xl text-xs font-bold"
                >
                  <Volume2 className="mr-1 h-3.5 w-3.5" />
                  Test Audio
                </Button>
              </div>
            </div>
          )}

          {(draftQ.structure === 'MULTIPLE_CHOICE' ||
            draftQ.structure === 'LISTENING' ||
            draftQ.structure === 'FILL_BLANK') && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  Answer Options &amp; Correct Answer
                </label>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2E7D1B]">
                  Correct: Option {draftQ.correctOptionIndex + 1}
                </span>
              </div>
              {draftQ.options.map((opt, idx) => {
                const isCorrect = draftQ.correctOptionIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 rounded-xl  p-1.5 transition ${
                      isCorrect ? '-[#63BF47] bg-emerald-50/50' : '-slate-200 bg-white'
                    }`}
                  >
                    <input
                      value={opt}
                      onChange={(e) => {
                        const nextOpts = [...draftQ.options];
                        nextOpts[idx] = e.target.value;
                        setDraftQ({ ...draftQ, options: nextOpts });
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="h-8 flex-1 rounded-lg bg-transparent px-2.5 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setDraftQ({ ...draftQ, correctOptionIndex: idx })}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                        isCorrect
                          ? 'bg-[#63BF47] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {isCorrect ? '✓ Correct Answer' : 'Set Correct'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {draftQ.structure === 'SENTENCE_BUILDER' && (
            <div className="space-y-3 rounded-xl  -slate-200 bg-slate-50 p-3">
              <div>
                <label className="text-xs font-bold text-slate-700">
                  Correct Word Tiles (comma-separated in exact order)
                </label>
                <input
                  value={tilesInput}
                  onChange={(e) => setTilesInput(e.target.value)}
                  placeholder="わたし, は, 学生, です"
                  className="mt-1 h-9 w-full rounded-xl  -slate-200 bg-white px-3 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700">
                  Extra Distractor Tiles (optional, comma-separated)
                </label>
                <input
                  value={distractorInput}
                  onChange={(e) => setDistractorInput(e.target.value)}
                  placeholder="を, 先生"
                  className="mt-1 h-9 w-full rounded-xl  -slate-200 bg-white px-3 text-xs"
                />
              </div>
            </div>
          )}

          {draftQ.structure === 'MATCHING_PAIRS' && (
            <div className="space-y-2 rounded-xl  -slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Matching Pairs</label>
                <button
                  type="button"
                  onClick={() =>
                    setDraftQ({ ...draftQ, pairs: [...draftQ.pairs, { left: '', right: '' }] })
                  }
                  className="text-xs font-bold text-[#000000] hover:underline"
                >
                  + Add Pair
                </button>
              </div>
              {draftQ.pairs.map((pair, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2">
                  <input
                    value={pair.left}
                    onChange={(e) => {
                      const nextPairs = [...draftQ.pairs];
                      nextPairs[idx] = { ...pair, left: e.target.value };
                      setDraftQ({ ...draftQ, pairs: nextPairs });
                    }}
                    placeholder="Japanese (e.g. 水)"
                    className="h-9 rounded-xl  -slate-200 bg-white px-3 text-xs"
                  />
                  <input
                    value={pair.right}
                    onChange={(e) => {
                      const nextPairs = [...draftQ.pairs];
                      nextPairs[idx] = { ...pair, right: e.target.value };
                      setDraftQ({ ...draftQ, pairs: nextPairs });
                    }}
                    placeholder="Meaning (e.g. Water)"
                    className="h-9 rounded-xl  -slate-200 bg-white px-3 text-xs"
                  />
                </div>
              ))}
            </div>
          )}

          {draftQ.structure === 'TRUE_FALSE' && (
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700">Correct Answer:</span>
              {[true, false].map((val) => (
                <button
                  key={String(val)}
                  type="button"
                  onClick={() => setDraftQ({ ...draftQ, correctBoolean: val })}
                  className={`rounded-xl  px-4 py-1.5 text-xs font-bold ${
                    draftQ.correctBoolean === val
                      ? '-[#63BF47] bg-emerald-50 text-[#2E7D1B]'
                      : '-slate-200 text-slate-600'
                  }`}
                >
                  {val ? 'True' : 'False'}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-slate-800">
                Answer Explanation (shown after Check on User Side)
              </label>

              {/* User-Side Font Size Selector (Presets + Exact px Input) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">User Font Size:</span>
                {EXPLANATION_FONT_SIZE_PRESETS.map((sz) => {
                  const active = (draftQ.explanationFontSize ?? 14) === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setDraftQ({ ...draftQ, explanationFontSize: sz })}
                      className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold transition ${
                        active
                          ? 'bg-[#0B5FFF] text-white shadow-2xs'
                          : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {sz}px
                    </button>
                  );
                })}
                <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-1.5 py-0.5">
                  <input
                    type="number"
                    min={10}
                    max={40}
                    value={draftQ.explanationFontSize ?? 14}
                    onChange={(e) =>
                      setDraftQ({
                        ...draftQ,
                        explanationFontSize: Math.min(
                          40,
                          Math.max(10, Number(e.target.value) || 14),
                        ),
                      })
                    }
                    className="w-11 bg-transparent text-center text-[11px] font-black text-slate-900 outline-none"
                    aria-label="Custom explanation font size in pixels"
                  />
                  <span className="text-[10px] font-bold text-slate-400">px</span>
                </div>
              </div>
            </div>

            <textarea
              rows={2}
              value={draftQ.explanation ?? ''}
              onChange={(e) => setDraftQ({ ...draftQ, explanation: e.target.value })}
              placeholder="Explain why this answer is correct..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-[#0B5FFF]"
            />

            {(draftQ.explanation ?? '').trim() && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-[#2E7D1B]">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                  User-Side Explanation Preview ({draftQ.explanationFontSize ?? 14}px)
                </p>
                <p
                  className="mt-0.5 whitespace-pre-line font-medium"
                  style={{
                    fontSize: `${draftQ.explanationFontSize ?? 14}px`,
                    lineHeight: 1.5,
                  }}
                >
                  {draftQ.explanation}
                </p>
              </div>
            )}
          </div>

          <Button
            type="button"
            onClick={saveQuestion}
            className="h-10 w-full rounded-xl bg-[#0B5FFF] text-xs font-bold text-white hover:bg-[#094AD0]"
          >
            {editingQuestionId ? (
              <>
                <Save className="mr-1.5 h-3.5 w-3.5" />
                Update Question &amp; Save
              </>
            ) : (
              <>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Question to Level {levelNumber}
              </>
            )}
          </Button>
        </div>

        {/* Duolingo-Style Level Questions Preview */}
        <div className="space-y-4 rounded-3xl  -black/10 bg-gradient-to-b from-[#F6FDE8] to-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between -b -black/10 pb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#000000]">
                <Layers className="h-3.5 w-3.5" />
                {levelTitle || `Level ${levelNumber}`}
              </span>
              <p className="text-[11px] text-slate-500">
                Interactive Duolingo-style preview ({questions.length} question(s))
              </p>
            </div>
            <span className="rounded-full bg-[#ADFF2F] px-3 py-1 text-xs font-extrabold text-[#000000]">
              +{xpReward} XP
            </span>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-2xl  -dashed -black/15 bg-white/80 p-8 text-center text-xs text-slate-500">
              No questions in Level {levelNumber} yet. Use the builder on the left to add Listening,
              Grammar, Word Tile, or Matching questions.
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q, idx) => {
                const picked = previewSelected[q.id];
                const checked = previewChecked[q.id];
                const builtTiles = previewTiles[q.id] ?? [];
                const isCorrect =
                  q.structure === 'TRUE_FALSE'
                    ? picked === q.correctBoolean
                    : q.structure === 'SENTENCE_BUILDER'
                      ? builtTiles.join(' ') === (q.correctSentenceOrder ?? []).join(' ')
                      : q.structure === 'MATCHING_PAIRS'
                        ? true
                        : picked === q.correctOptionIndex;

                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl  bg-white p-4 shadow-md shadow-black/5 space-y-3 ${
                      editingQuestionId === q.id ? 'ring-2 ring-[#000000]' : '-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-slate-600">
                        {q.structure === 'LISTENING' ? (
                          <Headphones className="h-3 w-3 text-[#000000]" />
                        ) : q.structure === 'SENTENCE_BUILDER' ? (
                          <Puzzle className="h-3 w-3 text-[#0B5FFF]" />
                        ) : (
                          <ListChecks className="h-3 w-3 text-[#63BF47]" />
                        )}
                        Q{idx + 1} · {q.structure.replace('_', ' ')}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditQuestion(q)}
                          className="rounded p-1 text-[#000000] hover:bg-[#F6FDE8]"
                          aria-label="Edit question"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-50"
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-50"
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteQuestion(q.id)}
                          className="rounded p-1 text-[#EA596F] hover:bg-rose-50"
                          aria-label="Delete question"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm font-extrabold text-[#11183C]">{q.prompt}</p>
                    {q.japaneseText && (
                      <p className="rounded-xl bg-slate-50 px-3 py-2 text-base font-bold text-[#11183C]">
                        {q.japaneseText}
                      </p>
                    )}

                    {q.structure === 'LISTENING' && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(q.audioText || q.japaneseText || '')}
                        className="inline-flex items-center gap-2 rounded-2xl -2 -[#1CB0F6] bg-[#E8F7FF] px-4 py-2 text-xs font-extrabold text-[#0B5FFF]"
                      >
                        <Volume2 className="h-4 w-4" />
                        Tap to Listen
                      </button>
                    )}

                    {(q.structure === 'MULTIPLE_CHOICE' ||
                      q.structure === 'LISTENING' ||
                      q.structure === 'FILL_BLANK') && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt, optIdx) => (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => {
                              setPreviewSelected({ ...previewSelected, [q.id]: optIdx });
                              setPreviewChecked({ ...previewChecked, [q.id]: false });
                            }}
                            className={`flex items-center justify-between gap-2 rounded-xl -2 px-3 py-2 text-left text-xs font-bold transition ${
                              picked === optIdx
                                ? ' bg-[#F6FDE8] text-[#000000]'
                                : '-slate-200 bg-white text-slate-700 hover:-slate-300'
                            }`}
                          >
                            <span>{opt}</span>
                            {q.correctOptionIndex === optIdx && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                                ✓ Correct
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}

                    {q.structure === 'SENTENCE_BUILDER' && (
                      <div className="space-y-2">
                        <div className="min-h-10 rounded-xl  -dashed -slate-300 bg-slate-50 p-2 flex flex-wrap gap-1.5">
                          {builtTiles.map((tile, tIdx) => (
                            <button
                              key={`${tile}-${tIdx}`}
                              type="button"
                              onClick={() =>
                                setPreviewTiles({
                                  ...previewTiles,
                                  [q.id]: builtTiles.filter((_, i) => i !== tIdx),
                                })
                              }
                              className="rounded-lg   bg-white px-2.5 py-1 text-xs font-bold text-[#000000]"
                            >
                              {tile}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {q.wordTiles.map((tile, tIdx) => (
                            <button
                              key={`${tile}-${tIdx}`}
                              type="button"
                              onClick={() =>
                                setPreviewTiles({
                                  ...previewTiles,
                                  [q.id]: [...builtTiles, tile],
                                })
                              }
                              className="rounded-lg  -slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 shadow-md shadow-black/5 hover:"
                            >
                              {tile}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {q.structure === 'MATCHING_PAIRS' && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {q.pairs.map((pair, pIdx) => (
                          <div
                            key={pIdx}
                            className="flex items-center justify-between rounded-xl  -slate-200 bg-slate-50 px-3 py-2 text-xs font-bold"
                          >
                            <span className="text-[#11183C]">{pair.left}</span>
                            <span className="text-[#000000]">{pair.right}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.structure === 'TRUE_FALSE' && (
                      <div className="grid grid-cols-2 gap-2">
                        {[true, false].map((val) => (
                          <button
                            key={String(val)}
                            type="button"
                            onClick={() => {
                              setPreviewSelected({ ...previewSelected, [q.id]: val });
                              setPreviewChecked({ ...previewChecked, [q.id]: false });
                            }}
                            className={`rounded-xl -2 py-2 text-xs font-bold ${
                              picked === val
                                ? ' bg-[#F6FDE8] text-[#000000]'
                                : '-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {val ? 'True' : 'False'}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setPreviewChecked({ ...previewChecked, [q.id]: true })}
                          className="rounded-xl bg-[#58CC02] px-4 py-1.5 text-xs font-extrabold uppercase text-white hover:bg-[#4FB600]"
                        >
                          Check
                        </button>

                        {q.explanation && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                            Explanation: {q.explanationFontSize ?? 14}px
                          </span>
                        )}
                      </div>

                      {checked && (
                        <div
                          className={`rounded-xl p-3 font-extrabold ${
                            isCorrect
                              ? 'bg-emerald-50 text-[#2E7D1B]'
                              : 'bg-rose-50 text-[#EA596F]'
                          }`}
                        >
                          <p className="inline-flex items-center gap-1 text-xs">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>{isCorrect ? 'Correct!' : 'Try again.'}</span>
                          </p>
                          {q.explanation && (
                            <p
                              className="mt-1 whitespace-pre-line font-medium"
                              style={{
                                fontSize: `${q.explanationFontSize ?? 14}px`,
                                lineHeight: 1.5,
                              }}
                            >
                              {q.explanation}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {pendingDeleteLevel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setPendingDeleteLevel(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-black text-slate-900">
              Do you really want to delete this?
            </h3>
            <p className="mt-1.5 text-xs font-semibold text-slate-500">
              Level {pendingDeleteLevel.levelNumber} and its questions will be permanently removed.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setPendingDeleteLevel(null)}
                className="rounded-xl bg-slate-100 px-5 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
              >
                No
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLevelMutation.mutate(pendingDeleteLevel.id);
                  setPendingDeleteLevel(null);
                }}
                className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-rose-500"
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
