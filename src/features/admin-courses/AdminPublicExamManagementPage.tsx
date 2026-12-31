import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Clock3,
  Code2,
  Copy,
  Download,
  FileText,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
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
import {
  PUBLIC_EXAM_PAPER_JSON_FORMAT,
  PUBLIC_SPOKEN_EXAM_JSON_FORMAT,
  SAMPLE_PUBLIC_SPOKEN_EXAM_JSON,
} from './adminJsonFileFormats';
import { compressListeningImage } from './compressListeningImage';
import { useAuthStore } from '@/stores/auth.store';
import { TeacherQuestionTheoryEditor } from '@/features/teacher-ecosystem/TeacherQuestionTheoryEditor';
import { teacherAuthFetch } from '@/features/teacher-ecosystem/teacherAuthFetch';
import { sanitizeTheoryHtml } from '@/features/admin-theory/theoryDocShared';

const EXAM_KINDS = [
  { slug: 'level-exam', kind: 'LEVEL', label: 'Level Exam' },
  { slug: 'mock-exam', kind: 'MOCK', label: 'Mock Exam' },
  { slug: 'full-exam', kind: 'FULL', label: 'Full Exam' },
] as const;

const PAPER_TYPES = [
  { slug: 'vocabulary-papers', type: 'VOCABULARY', label: 'Vocabulary papers' },
  { slug: 'grammar-papers', type: 'GRAMMAR', label: 'Grammar papers' },
  { slug: 'reading-papers', type: 'READING', label: 'Reading papers' },
  { slug: 'listening-papers', type: 'LISTENING', label: 'Listening papers' },
  { slug: 'spoken-exam', type: 'SPOKEN', label: 'Spoken Exam' },
  { slug: 'mcq-exam', type: 'MCQ', label: 'MCQ Exam' },
  { slug: 'writing-exams', type: 'WRITING', label: 'Writing exams' },
] as const;

interface CountryOption {
  id: string;
  code: string;
  name: string;
  flagEmoji?: string;
  status: string;
  displayOrder?: number;
}

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  countryCode?: string;
  status: string;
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

interface PaperQuestion {
  id: string;
  structure: string;
  prompt: string;
  japaneseText?: string;
  audioText?: string;
  imageDataUrl?: string;
  options: string[];
  correctOptionIndex: number;
  wordTiles?: string[];
  correctSentenceOrder?: string[];
  pairs?: Array<{ left: string; right: string }>;
  correctBoolean?: boolean;
  explanation?: string;
  explanationFontSize?: number;
  briefExplanation?: boolean;
  explanationTheoryId?: string;
  explanationTheoryTitle?: string;
  explanationTheorySummary?: string;
  explanationTheoryHtml?: string;
  required?: boolean;
  marks?: number;
  modelAnswer?: string;
  wordLimit?: number;
  spokenStimulus?: 'LISTENING' | 'IMAGE';
}

interface PublicExamPaper {
  id: string;
  examKind: string;
  paperType: string;
  countryCode: string;
  categoryId: string;
  categoryTitle: string;
  subCategoryId: string;
  subCategoryTitle: string;
  paperNumber: number;
  title: string;
  instructions?: string;
  durationMinutes?: number;
  passingScore?: number;
  xpReward?: number;
  status?: string;
  shuffleQuestions?: boolean;
  showAnswersAfterSubmit?: boolean;
  questions: PaperQuestion[];
  createdAt: string;
}

interface PaperSettings {
  title: string;
  instructions: string;
  durationMinutes: number;
  passingScore: number;
  xpReward: number;
  status: 'DRAFT' | 'PUBLISHED';
  shuffleQuestions: boolean;
  showAnswersAfterSubmit: boolean;
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

function defaultPaperSettings(_paperNumber: number, paperType?: string): PaperSettings {
  return {
    title: '',
    instructions:
      paperType === 'SPOKEN'
        ? 'Read the question. Then either listen, or look at the image. Write your answer as a paragraph.'
        : 'Answer every required question. Choose one answer for each MCQ.',
    durationMinutes: 30,
    passingScore: 60,
    xpReward: 15,
    status: 'PUBLISHED',
    shuffleQuestions: false,
    showAnswersAfterSubmit: true,
  };
}

function isSpokenPaper(paperType?: string) {
  return paperType === 'SPOKEN';
}

function spokenStimulusOf(
  question: Pick<PaperQuestion, 'spokenStimulus' | 'audioText' | 'imageDataUrl'>,
): 'LISTENING' | 'IMAGE' {
  if (question.spokenStimulus === 'IMAGE' || question.spokenStimulus === 'LISTENING') {
    return question.spokenStimulus;
  }
  if ((question.imageDataUrl ?? '').trim() && !(question.audioText ?? '').trim()) {
    return 'IMAGE';
  }
  return 'LISTENING';
}

function forcePaperQuestion(question: PaperQuestion, paperType?: string): PaperQuestion {
  if (paperType === 'LISTENING') {
    return {
      ...question,
      structure: 'LISTENING',
      options: question.options.length >= 2 ? question.options : ['', '', '', ''],
      modelAnswer: '',
      wordLimit: undefined,
    };
  }
  if (paperType === 'SPOKEN') {
    const spokenStimulus = spokenStimulusOf(question);
    return {
      ...question,
      structure: 'SPOKEN',
      options: [],
      wordLimit: question.wordLimit || 120,
      spokenStimulus,
      audioText: spokenStimulus === 'LISTENING' ? (question.audioText ?? '') : '',
      imageDataUrl: spokenStimulus === 'IMAGE' ? (question.imageDataUrl ?? '') : '',
    };
  }
  return question;
}

function emptyMcq(paperType?: string): PaperQuestion {
  const structure =
    paperType === 'LISTENING'
      ? 'LISTENING'
      : paperType === 'SPOKEN'
        ? 'SPOKEN'
        : paperType === 'WRITING'
          ? 'WRITING'
          : 'MULTIPLE_CHOICE';
  return {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    structure,
    prompt: '',
    japaneseText: '',
    audioText: '',
    imageDataUrl: '',
    options: structure === 'WRITING' || structure === 'SPOKEN' ? [] : ['', '', '', ''],
    correctOptionIndex: 0,
    explanation: '',
    required: true,
    marks: 1,
    modelAnswer: '',
    wordLimit: structure === 'WRITING' || structure === 'SPOKEN' ? 120 : undefined,
    spokenStimulus: structure === 'SPOKEN' ? 'LISTENING' : undefined,
  };
}

function normalizeQuestion(
  raw: Partial<PaperQuestion> | Record<string, unknown>,
  index: number,
): PaperQuestion {
  const rec = raw as Record<string, unknown>;
  const options = Array.isArray(raw.options)
    ? raw.options.map((item) => String(item ?? ''))
    : ['', '', '', ''];
  while (options.length < 2) options.push('');
  return {
    id: String(raw.id ?? `q-${Date.now()}-${index}`),
    structure: String(raw.structure ?? 'MULTIPLE_CHOICE'),
    prompt: String(raw.prompt ?? ''),
    japaneseText: String(raw.japaneseText ?? ''),
    audioText: String(raw.audioText ?? ''),
    imageDataUrl: String(raw.imageDataUrl ?? rec.imageUrl ?? rec.image ?? ''),
    options,
    correctOptionIndex: Math.max(0, Number(raw.correctOptionIndex) || 0),
    wordTiles: Array.isArray(raw.wordTiles) ? raw.wordTiles.map((item) => String(item)) : [],
    correctSentenceOrder: Array.isArray(raw.correctSentenceOrder)
      ? raw.correctSentenceOrder.map((item) => String(item))
      : [],
    pairs: Array.isArray(raw.pairs)
      ? raw.pairs.map((pair) => ({
        left: String((pair as { left?: string }).left ?? ''),
        right: String((pair as { right?: string }).right ?? ''),
      }))
      : [],
    correctBoolean: Boolean(raw.correctBoolean),
    explanation: String(raw.explanation ?? ''),
    explanationFontSize: Number(raw.explanationFontSize) || 14,
    briefExplanation: Boolean(raw.briefExplanation),
    explanationTheoryId: String(raw.explanationTheoryId ?? ''),
    explanationTheoryTitle: String(raw.explanationTheoryTitle ?? ''),
    explanationTheorySummary: String(raw.explanationTheorySummary ?? ''),
    explanationTheoryHtml: String(raw.explanationTheoryHtml ?? ''),
    required: raw.required !== false,
    marks: Math.max(1, Number(raw.marks) || 1),
    modelAnswer: String(raw.modelAnswer ?? ''),
    wordLimit: raw.wordLimit ? Math.max(1, Number(raw.wordLimit) || 120) : undefined,
    spokenStimulus:
      String(raw.spokenStimulus ?? rec.stimulus ?? '').toUpperCase() === 'IMAGE'
        ? 'IMAGE'
        : String(raw.spokenStimulus ?? rec.stimulus ?? '').toUpperCase() === 'LISTENING'
          ? 'LISTENING'
          : undefined,
  };
}

interface PublicExamMerge {
  id: string;
  title: string;
  description: string;
  examKind: string;
  countryCode: string;
  categoryId: string;
  categoryTitle: string;
  subCategoryId: string;
  subCategoryTitle: string;
  paperIds: string[];
  status: string;
  totalQuestions: number;
  totalMinutes: number;
  updatedAt?: string;
}

export function AdminPublicExamManagementPage({
  variant = 'admin',
}: {
  variant?: 'admin' | 'teacher';
} = {}) {
  const params = useParams();
  const examKind = variant === 'teacher' ? 'full-exam' : (params.examKind ?? '');
  const paperType = params.paperType ?? '';
  const teacherId = params.teacherId ?? '';
  const examHome =
    variant === 'teacher' ? `/teacher/${teacherId}/exams` : '/admin/public-exam-management';
  const papersApi =
    variant === 'teacher'
      ? `${env.VITE_API_BASE_URL}/teacher-ecosystem/teacher/full-exam-papers`
      : `${env.VITE_API_BASE_URL}/admin/public-exam-papers`;

  const [mergeId, setMergeId] = useState('');
  const [mergeTitle, setMergeTitle] = useState('');
  const [mergeDescription, setMergeDescription] = useState('');
  const [mergePaperIds, setMergePaperIds] = useState<string[]>([]);
  const [mergeAddPaperId, setMergeAddPaperId] = useState('');
  const [mergeSaving, setMergeSaving] = useState(false);
  const [mergeFeedback, setMergeFeedback] = useState('');

  const { data: publicExamMerges = [] } = useQuery<PublicExamMerge[]>({
    queryKey: ['admin-public-exam-merges'],
    enabled: variant === 'admin',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/public-exam-merges`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as PublicExamMerge[];
    },
  });

  const connectedMergeTitlesByPaperId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const m of publicExamMerges) {
      for (const pid of m.paperIds ?? []) {
        const list = map.get(pid) ?? [];
        if (m.title && !list.includes(m.title)) list.push(m.title);
        map.set(pid, list);
      }
    }
    return map;
  }, [publicExamMerges]);
  const examFetch = (url: string, init?: RequestInit) => {
    if (variant !== 'teacher') return fetch(url, init);
    const token = useAuthStore.getState().accessToken;
    const headers = new Headers(init?.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    return fetch(url, { ...init, headers });
  };
  const queryClient = useQueryClient();

  const selectedKind = EXAM_KINDS.find((item) => item.slug === examKind) ?? null;
  const selectedPaper = PAPER_TYPES.find((item) => item.slug === paperType) ?? null;

  const { data: countries = [] } = useQuery<CountryOption[]>({
    queryKey: ['admin-countries'],
    enabled: Boolean(selectedKind && selectedPaper),
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryOption[];
    },
  });

  const { data: courseCategories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    enabled: Boolean(selectedKind && selectedPaper),
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageRecord[]>({
    queryKey: ['admin-category-pages'],
    enabled: Boolean(selectedKind && selectedPaper),
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageRecord[];
    },
  });

  const [selectedCountryCode, setSelectedCountryCode] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSubCatId, setSelectedSubCatId] = useState('');
  const [paperNumber, setPaperNumber] = useState(1);
  const [paperSettings, setPaperSettings] = useState<PaperSettings>(defaultPaperSettings(1));
  const [questions, setQuestions] = useState<PaperQuestion[]>([emptyMcq(selectedPaper?.type)]);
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
  const [renamePaper, setRenamePaper] = useState<PublicExamPaper | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [renamePending, setRenamePending] = useState(false);
  const [driveSavePending, setDriveSavePending] = useState(false);
  const loadedPaperKeyRef = useRef('');

  const publishedCountries = useMemo(
    () =>
      countries
        .filter((country) => String(country.status ?? '').toUpperCase() === 'PUBLISHED')
        .slice()
        .sort(
          (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
        ),
    [countries],
  );

  const publishedCategories = useMemo(
    () =>
      courseCategories.filter(
        (category) => String(category.status ?? '').toUpperCase() === 'PUBLISHED',
      ),
    [courseCategories],
  );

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

  const subCategoriesForCategory = useMemo(() => {
    if (!selectedCategory) return [];
    const targetRoute = normalizeRoute(selectedCategory.ctaLink);
    const matchedPage = categoryPages.find(
      (page) =>
        page.categoryId === selectedCategory.id ||
        (targetRoute && normalizeRoute(page.targetRoute) === targetRoute),
    );
    return (matchedPage?.subCategories ?? []).filter((sub) => sub.id && sub.title);
  }, [categoryPages, selectedCategory]);

  const selectedSubCat = useMemo(
    () => subCategoriesForCategory.find((sub) => sub.id === selectedSubCatId) ?? null,
    [selectedSubCatId, subCategoriesForCategory],
  );

  const papersQuery = useQuery<PublicExamPaper[]>({
    queryKey: [
      variant === 'teacher' ? 'teacher-full-exam-papers' : 'admin-public-exam-papers',
      selectedKind?.kind ?? '',
      selectedPaper?.type ?? '',
      selectedCountryCode,
      selectedCategoryId,
      selectedSubCatId,
    ],
    enabled: Boolean(selectedKind && selectedPaper && selectedSubCatId),
    queryFn: async () => {
      const params = new URLSearchParams({
        examKind: selectedKind?.kind ?? '',
        paperType: selectedPaper?.type ?? '',
        countryCode: selectedCountryCode,
        categoryId: selectedCategoryId,
        subCategoryId: selectedSubCatId,
      });
      const res = await examFetch(`${papersApi}?${params.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load public exam papers.');
      return (await res.json()) as PublicExamPaper[];
    },
  });

  const papersForSelection = papersQuery.data ?? [];
  const selectedSavedPaper =
    papersForSelection.find((paper) => paper.paperNumber === paperNumber) ?? null;

  const paperChoices = useMemo(() => {
    const maxSaved = papersForSelection.reduce((acc, paper) => Math.max(acc, paper.paperNumber), 0);
    const maxChoice = Math.max(maxSaved + 1, paperNumber, 1);
    return Array.from({ length: maxChoice }, (_, index) => index + 1);
  }, [paperNumber, papersForSelection]);

  useEffect(() => {
    if (!selectedKind || !selectedPaper) return;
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
  }, [selectedKind, selectedPaper]);

  useEffect(() => {
    if (!jsonCodeOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setJsonCodeOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [jsonCodeOpen]);

  useEffect(() => {
    loadedPaperKeyRef.current = '';
    setPaperNumber(1);
    setQuestions([emptyMcq(selectedPaper?.type)]);
    setPaperSettings(defaultPaperSettings(1, selectedPaper?.type));
    setSavedNotice(null);
    setSaveError(null);
    setImportFileName('');
    setImportErrors([]);
    setJsonCodeOpen(false);
    setJsonCodeText('');
    setJsonCodeErrors([]);
    setRenamePaper(null);
    setRenameTitle('');
  }, [examKind, paperType, selectedPaper?.type]);

  useEffect(() => {
    if (!selectedSubCatId) {
      loadedPaperKeyRef.current = '';
      return;
    }
    if (!papersQuery.isFetched || papersQuery.isLoading) return;
    const loadKey = `${selectedKind?.kind ?? ''}:${selectedPaper?.type ?? ''}:${selectedSubCatId}:${paperNumber}`;
    if (loadedPaperKeyRef.current === loadKey) return;
    loadedPaperKeyRef.current = loadKey;
    const existing = papersForSelection.find((paper) => paper.paperNumber === paperNumber);
    if (existing) {
      const loaded = (existing.questions ?? []).map((question, index) =>
        forcePaperQuestion(normalizeQuestion(question, index), selectedPaper?.type),
      );
      setQuestions(loaded.length > 0 ? loaded : [emptyMcq(selectedPaper?.type)]);
      setPaperSettings({
        title: (existing.title ?? '').trim(),
        instructions:
          existing.instructions ??
          defaultPaperSettings(paperNumber, selectedPaper?.type).instructions,
        durationMinutes: Math.max(1, Number(existing.durationMinutes) || 30),
        passingScore: Math.min(100, Math.max(1, Number(existing.passingScore) || 60)),
        xpReward: Math.max(1, Number(existing.xpReward) || 15),
        status: existing.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED',
        shuffleQuestions: Boolean(existing.shuffleQuestions),
        showAnswersAfterSubmit: existing.showAnswersAfterSubmit !== false,
      });
      return;
    }
    setQuestions([emptyMcq(selectedPaper?.type)]);
    setPaperSettings(defaultPaperSettings(paperNumber, selectedPaper?.type));
  }, [
    paperNumber,
    papersForSelection,
    papersQuery.isFetched,
    papersQuery.isLoading,
    selectedKind?.kind,
    selectedPaper?.type,
    selectedSubCatId,
  ]);

  const resetPaperEditor = () => {
    loadedPaperKeyRef.current = '';
    setPaperNumber(1);
    setQuestions([emptyMcq(selectedPaper?.type)]);
    setPaperSettings(defaultPaperSettings(1, selectedPaper?.type));
    setSavedNotice(null);
    setSaveError(null);
    setImportErrors([]);
    setJsonCodeErrors([]);
  };

  const handleSelectCountry = (countryCode: string) => {
    setSelectedCountryCode(countryCode);
    setSelectedCategoryId('');
    setSelectedSubCatId('');
    resetPaperEditor();
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedSubCatId('');
    resetPaperEditor();
  };

  const handleSelectSubCategory = (subCategoryId: string) => {
    setSelectedSubCatId(subCategoryId);
    resetPaperEditor();
  };

  const persistPaper = async (nextQuestions: PaperQuestion[]) => {
    if (!selectedKind || !selectedPaper) throw new Error('Choose an exam section first.');
    if (!selectedCountry) throw new Error('Please select a Country first.');
    if (!selectedCategory) throw new Error('Please select a Course first.');
    if (!selectedSubCat) throw new Error('Please select a Course sub-category first.');

    if (!paperSettings.title.trim()) throw new Error('Paper title is required.');
    if (paperSettings.durationMinutes < 1)
      throw new Error('Add the time given to take this paper.');

    let questionsForSave = nextQuestions;
    if (variant === 'teacher') {
      questionsForSave = [];
      for (const question of nextQuestions) {
        if (!question.briefExplanation) {
          questionsForSave.push(question);
          continue;
        }
        const theoryTitle = (
          question.explanationTheoryTitle ||
          question.prompt ||
          'Question theory'
        ).trim();
        const theoryHtml = sanitizeTheoryHtml(question.explanationTheoryHtml || '');
        if (!theoryHtml.replace(/<[^>]+>/g, '').trim()) {
          throw new Error(
            'Brief explanation is ticked. Write and save the full theory for that question.',
          );
        }
        const theoryRes = await teacherAuthFetch('/teacher-ecosystem/teacher/theory', {
          method: 'PUT',
          body: JSON.stringify({
            id: question.explanationTheoryId || undefined,
            title: theoryTitle,
            summary: question.explanationTheorySummary || question.explanation || '',
            documentHtml: theoryHtml,
            countryCode: selectedCountry.code,
            categoryId: selectedCategory.id,
            categoryTitle: selectedCategory.title,
            subCategoryId: selectedSubCat.id,
            subCategoryTitle: selectedSubCat.title,
            questionId: question.id,
            paperTitle: paperSettings.title.trim(),
            paperType: selectedPaper.type,
            status: 'PUBLISHED',
          }),
        });
        if (!theoryRes.ok) throw new Error('Could not save the question theory.');
        const savedTheory = (await theoryRes.json()) as {
          id: string;
          title: string;
          documentHtml: string;
        };
        questionsForSave.push({
          ...question,
          briefExplanation: true,
          explanationTheoryId: savedTheory.id,
          explanationTheoryTitle: savedTheory.title,
          explanationTheorySummary: question.explanationTheorySummary || question.explanation || '',
          explanationTheoryHtml: savedTheory.documentHtml,
        });
      }
      setQuestions(questionsForSave);
    }

    const prepared = questionsForSave
      .map((question, index) =>
        forcePaperQuestion(normalizeQuestion(question, index), selectedPaper.type),
      )
      .filter(
        (question) =>
          question.prompt.trim() ||
          question.options.some((option) => option.trim()) ||
          Boolean(question.modelAnswer?.trim()),
      );

    if (prepared.length === 0) {
      throw new Error('Add at least one question. Each question is required.');
    }

    for (const [index, question] of prepared.entries()) {
      if (!question.prompt.trim()) {
        throw new Error(`Question ${index + 1} is required.`);
      }
      if (selectedPaper.type === 'LISTENING') {
        const filled = question.options.map((option) => option.trim()).filter(Boolean);
        if (filled.length < 2) {
          throw new Error(`Question ${index + 1} needs at least two answer options.`);
        }
        const correct = question.options[question.correctOptionIndex]?.trim() ?? '';
        if (!correct) {
          throw new Error(`Question ${index + 1} needs a correct answer.`);
        }
        continue;
      }
      if (selectedPaper.type === 'SPOKEN') {
        if (spokenStimulusOf(question) === 'LISTENING' && !(question.audioText ?? '').trim()) {
          throw new Error(`Question ${index + 1} needs listening text.`);
        }
        if (spokenStimulusOf(question) === 'IMAGE' && !(question.imageDataUrl ?? '').trim()) {
          throw new Error(`Question ${index + 1} needs an image.`);
        }
        continue;
      }
      if (question.structure === 'WRITING' || question.structure === 'SPOKEN') {
        continue;
      }
      if (question.structure === 'TRUE_FALSE') {
        continue;
      }
      if (
        question.structure === 'MULTIPLE_CHOICE' ||
        question.structure === 'LISTENING' ||
        question.structure === 'FILL_BLANK' ||
        question.options.some((option) => option.trim())
      ) {
        const filled = question.options.map((option) => option.trim()).filter(Boolean);
        if (filled.length < 2) {
          throw new Error(`Question ${index + 1} needs at least two answer options.`);
        }
        const correct = question.options[question.correctOptionIndex]?.trim() ?? '';
        if (!correct) {
          throw new Error(`Question ${index + 1} needs a correct answer.`);
        }
      }
    }

    const res = await examFetch(papersApi, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examKind: selectedKind.kind,
        paperType: selectedPaper.type,
        countryCode: selectedCountry.code,
        categoryId: selectedCategory.id,
        categoryTitle: selectedCategory.title,
        subCategoryId: selectedSubCat.id,
        subCategoryTitle: selectedSubCat.title,
        paperNumber,
        title: paperSettings.title.trim(),
        instructions: paperSettings.instructions.trim(),
        durationMinutes: paperSettings.durationMinutes,
        passingScore: paperSettings.passingScore,
        xpReward: paperSettings.xpReward,
        status: paperSettings.status,
        shuffleQuestions: paperSettings.shuffleQuestions,
        showAnswersAfterSubmit: paperSettings.showAnswersAfterSubmit,
        questions: prepared,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(text || 'Could not save this paper.');
    }
    const saved = (await res.json()) as PublicExamPaper;
    loadedPaperKeyRef.current = `${selectedSubCat.id}:${paperNumber}`;
    setQuestions(prepared.length > 0 ? prepared : [emptyMcq(selectedPaper.type)]);
    setSavedNotice(
      `Saved ${selectedSubCat.title} · ${paperSettings.title.trim()} (${prepared.length} question${prepared.length === 1 ? '' : 's'}, ${paperSettings.durationMinutes} min)`,
    );
    await queryClient.invalidateQueries({
      queryKey: [variant === 'teacher' ? 'teacher-full-exam-papers' : 'admin-public-exam-papers'],
    });
    await queryClient.invalidateQueries({ queryKey: ['catalog-teacher-exam-papers'] });
    return saved;
  };

  const saveMutation = useMutation({
    mutationFn: async () => persistPaper(questions),
    onError: (error: Error) => setSaveError(error.message),
    onSuccess: () => setSaveError(null),
  });

  const paperDisplayName = (paper: PublicExamPaper) => {
    const savedTitle = (paper.title ?? '').trim();
    if (paper.paperNumber === paperNumber && paperSettings.title.trim()) {
      return paperSettings.title.trim();
    }
    return savedTitle || 'Untitled paper';
  };

  const currentPaperTitle =
    paperSettings.title.trim() ||
    (papersForSelection.find((paper) => paper.paperNumber === paperNumber)?.title ?? '').trim() ||
    'Untitled paper';

  const openRenamePaper = (paper: PublicExamPaper) => {
    setRenamePaper(paper);
    setRenameTitle(paperDisplayName(paper));
    setSaveError(null);
  };

  const saveRenamedPaper = async () => {
    if (!renamePaper) return;
    const nextTitle = renameTitle.trim();
    if (!nextTitle) {
      setSaveError('Paper name is required.');
      return;
    }
    setRenamePending(true);
    setSaveError(null);
    try {
      const res = await examFetch(papersApi, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examKind: renamePaper.examKind,
          paperType: renamePaper.paperType,
          countryCode: renamePaper.countryCode,
          categoryId: renamePaper.categoryId,
          categoryTitle: renamePaper.categoryTitle,
          subCategoryId: renamePaper.subCategoryId,
          subCategoryTitle: renamePaper.subCategoryTitle,
          paperNumber: renamePaper.paperNumber,
          title: nextTitle,
          instructions: renamePaper.instructions ?? '',
          durationMinutes: renamePaper.durationMinutes ?? 30,
          passingScore: renamePaper.passingScore ?? 60,
          xpReward: renamePaper.xpReward ?? 15,
          status: renamePaper.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED',
          shuffleQuestions: Boolean(renamePaper.shuffleQuestions),
          showAnswersAfterSubmit: renamePaper.showAnswersAfterSubmit !== false,
          questions: renamePaper.questions,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'Could not rename this paper.');
      }
      if (renamePaper.paperNumber === paperNumber) {
        setPaperSettings((current) => ({ ...current, title: nextTitle }));
      }
      setSavedNotice(`Renamed paper to ${nextTitle}.`);
      setRenamePaper(null);
      await queryClient.invalidateQueries({
        queryKey: [variant === 'teacher' ? 'teacher-full-exam-papers' : 'admin-public-exam-papers'],
      });
      await queryClient.invalidateQueries({ queryKey: ['catalog-teacher-exam-papers'] });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not rename this paper.');
    } finally {
      setRenamePending(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await examFetch(`${papersApi}/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Could not delete this paper.');
    },
    onSuccess: async () => {
      setSavedNotice('Paper deleted.');
      loadedPaperKeyRef.current = '';
      setQuestions([emptyMcq(selectedPaper?.type)]);
      setPaperSettings(defaultPaperSettings(paperNumber, selectedPaper?.type));
      await queryClient.invalidateQueries({
        queryKey: [variant === 'teacher' ? 'teacher-full-exam-papers' : 'admin-public-exam-papers'],
      });
      await queryClient.invalidateQueries({ queryKey: ['catalog-teacher-exam-papers'] });
    },
    onError: (error: Error) => setSaveError(error.message),
  });

  const updateQuestion = (id: string, patch: Partial<PaperQuestion>) => {
    setQuestions((current) =>
      current.map((question) => (question.id === id ? { ...question, ...patch } : question)),
    );
  };

  const moveQuestion = (index: number, delta: -1 | 1) => {
    setQuestions((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
  };

  const duplicateQuestion = (question: PaperQuestion) => {
    setQuestions((current) => [
      ...current,
      {
        ...question,
        id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        options: [...question.options],
      },
    ]);
  };

  const totalMarks = questions.reduce(
    (sum, question) => sum + Math.max(1, Number(question.marks) || 1),
    0,
  );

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
      setSaveError(
        error instanceof Error ? error.message : 'Could not save the Google Drive path.',
      );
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
        : `${sourceLabel || 'public-exam-paper'}.json`);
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
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Questions were imported, but the JSON file could not be saved to Google Drive.',
      );
      return ' JSON file was not saved to Google Drive.';
    }
  };

  const formatJsonForView = (text: string) => {
    try {
      return JSON.stringify(JSON.parse(text) as unknown, null, 2);
    } catch {
      return text;
    }
  };

  const applyImportedQuestionsJson = async (text: string, sourceLabel: string) => {
    if (!selectedSubCat) {
      setSaveError('Please select a Course sub-category first.');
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
      const imported = parsed.questions.map((question, index) =>
        forcePaperQuestion(normalizeQuestion(question, index), selectedPaper?.type),
      );
      const currentFilled = questions.filter(
        (question) => question.prompt.trim() || question.options.some((option) => option.trim()),
      );
      const next = importReplaceExisting ? imported : [...currentFilled, ...imported];
      setQuestions(next.length > 0 ? next : [emptyMcq(selectedPaper?.type)]);
      await persistPaper(next);
      const driveNotice = await saveImportedJsonToDrive(text, sourceLabel);
      setSavedNotice(
        `Imported ${imported.length} question${imported.length === 1 ? '' : 's'} from ${sourceLabel}. ${currentPaperTitle} now has ${next.length} question${next.length === 1 ? '' : 's'}.${driveNotice}`,
      );
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not import that JSON.');
      return false;
    } finally {
      setImportPending(false);
    }
  };

  const handleImportQuestionsFile = async (file: File | undefined) => {
    if (!file) return;
    if (!jsonSaveFileName.trim()) setJsonSaveFileName(file.name);
    const text = await file.text();
    setJsonCodeText(formatJsonForView(text));
    setJsonCodeOpen(true);
    await applyImportedQuestionsJson(text, file.name);
  };

  const heading = useMemo(() => {
    if (selectedKind && selectedPaper) return `${selectedKind.label} · ${selectedPaper.label}`;
    if (selectedKind) return selectedKind.label;
    return variant === 'teacher' ? 'Exam Management' : 'Public Exam Management';
  }, [selectedKind, selectedPaper, variant]);

  if (examKind && !selectedKind) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-xl font-extrabold text-slate-900">Exam section not found</h1>
        <Link to={examHome} className="mt-3 inline-block text-sm font-bold text-[#0B5FFF]">
          Back to {variant === 'teacher' ? 'Exam Management' : 'Public Exam Management'}
        </Link>
      </div>
    );
  }

  if (paperType && !selectedPaper) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-xl font-extrabold text-slate-900">Paper type not found</h1>
        <Link
          to={
            variant === 'teacher'
              ? examHome
              : `/admin/public-exam-management/${selectedKind?.slug ?? ''}`
          }
          className="mt-3 inline-block text-sm font-bold text-[#0B5FFF]"
        >
          Back to {selectedKind?.label ?? 'Public Exam Management'}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-3 sm:px-6 lg:px-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {selectedKind && (
            <Link
              to={
                selectedPaper
                  ? variant === 'teacher'
                    ? examHome
                    : `/admin/public-exam-management/${selectedKind.slug}`
                  : examHome
              }
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-black"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {selectedPaper
                ? selectedKind.label
                : variant === 'teacher'
                  ? 'Exam Management'
                  : 'Public Exam Management'}
            </Link>
          )}
          <h1 className="text-2xl font-extrabold text-slate-900">{heading}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {selectedPaper
              ? isSpokenPaper(selectedPaper.type)
                ? `Select a country, course, sub-category, and paper number. Each spoken question is either a listening question or an image question. The student then writes the answer as a paragraph. You can also upload a JSON file, paste JSON code, or save through a Google Drive path.`
                : `Select a country, course, sub-category, and paper number, then add MCQ questions one by one like a form. You can also upload a JSON file, paste JSON code, or save through a Google Drive path.`
              : selectedKind
                ? `Choose a paper type under ${selectedKind.label}.`
                : 'Manage public exams by Level Exam, Mock Exam, and Full Exam. Each exam is divided into vocabulary, grammar, reading, listening, spoken, MCQ, and writing papers.'}
          </p>
        </div>
        {selectedPaper && selectedSubCat && (
          <div className="flex flex-wrap items-center gap-2">
            {selectedSavedPaper?.id && (
              <>
                <button
                  type="button"
                  onClick={() => openRenamePaper(selectedSavedPaper)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Rename paper
                </button>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(selectedSavedPaper.id)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete paper
                </button>
              </>
            )}
            <Button
              type="button"
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              className="h-10 rounded-xl bg-black px-4 text-xs font-extrabold text-white"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saveMutation.isPending ? 'Saving paper...' : 'Save paper'}
            </Button>
          </div>
        )}
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}
      {saveError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      {!selectedKind && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {EXAM_KINDS.map((kind, idx) => {
            const accents = [
              { bg: '#DBEAFE', text: '#1D4ED8', tag: 'Step-by-step' },
              { bg: '#EDE9FE', text: '#6D28D2', tag: 'Timed Practice' },
              { bg: '#DCFCE7', text: '#15803D', tag: 'Comprehensive' },
            ];
            const accent = accents[idx % accents.length]!;
            return (
              <Link
                key={kind.slug}
                to={`${examHome}/${kind.slug}`}
                className="ts-tactile-card group flex flex-col justify-between rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-xs transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div>
                  <span
                    className="inline-block rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider"
                    style={{ backgroundColor: accent.bg, color: accent.text }}
                  >
                    {accent.tag}
                  </span>
                  <p className="mt-4 text-xl font-black text-[#111111]">{kind.label}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                    Vocabulary, grammar, reading, listening, spoken, MCQ, and writing papers.
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-black/[0.05] pt-3.5 text-xs font-extrabold text-[#111111]">
                  <span>Open {kind.label}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-white transition group-hover:translate-x-0.5">
                    →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {variant === 'admin' && (!selectedKind || !selectedPaper) && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                Exam Merge Order
              </h2>
              <p className="text-xs text-slate-500">
                Connect multiple public exam papers in order to build one combined exam paper.
                Connected papers show a Connected badge in their sections.
              </p>
            </div>
            {mergeId && (
              <button
                type="button"
                onClick={() => {
                  setMergeId('');
                  setMergeTitle('');
                  setMergeDescription('');
                  setMergePaperIds([]);
                  setMergeFeedback('');
                }}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                + New Merged Exam
              </button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              value={mergeTitle}
              onChange={(e) => setMergeTitle(e.target.value)}
              placeholder="Merged exam title (e.g. JLPT N5 Complete Paper 1)"
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
            />
            <input
              value={mergeDescription}
              onChange={(e) => setMergeDescription(e.target.value)}
              placeholder="Short description (optional)"
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mergeAddPaperId}
              onChange={(e) => setMergeAddPaperId(e.target.value)}
              className="h-10 min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800"
            >
              <option value="">-- Select a paper to connect --</option>
              {(papersQuery.data ?? [])
                .filter((p) => !mergePaperIds.includes(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.examKind} · {p.paperType}] {paperDisplayName(p)} ({p.questions?.length ?? 0}{' '}
                    Qs)
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={!mergeAddPaperId}
              onClick={() => {
                if (!mergeAddPaperId || mergePaperIds.includes(mergeAddPaperId)) return;
                setMergePaperIds((prev) => [...prev, mergeAddPaperId]);
                setMergeAddPaperId('');
              }}
              className="inline-flex h-10 items-center gap-1 rounded-xl bg-black px-4 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Connect Paper
            </button>
          </div>

          {mergePaperIds.length > 0 && (
            <div className="space-y-1.5">
              {mergePaperIds.map((pid, idx) => {
                const p = (papersQuery.data ?? []).find((item) => item.id === pid);
                return (
                  <div
                    key={pid}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black text-[10px] font-black text-[#ADFF2F]">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-slate-900">
                        {p
                          ? `[${p.examKind} · ${p.paperType}] ${paperDisplayName(p)} (${p.questions?.length ?? 0} Qs)`
                          : pid}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setMergePaperIds((prev) => {
                            const next = [...prev];
                            [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                            return next;
                          })
                        }
                        className="rounded-lg p-1 text-slate-600 hover:bg-slate-200 disabled:opacity-30"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mergePaperIds.length - 1}
                        onClick={() =>
                          setMergePaperIds((prev) => {
                            const next = [...prev];
                            [next[idx], next[idx + 1]] = [next[idx + 1]!, next[idx]!];
                            return next;
                          })
                        }
                        className="rounded-lg p-1 text-slate-600 hover:bg-slate-200 disabled:opacity-30"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMergePaperIds((prev) => prev.filter((id) => id !== pid))
                        }
                        className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                        aria-label="Remove paper"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-700">{mergeFeedback}</span>
            <button
              type="button"
              disabled={mergeSaving || !mergeTitle.trim() || mergePaperIds.length === 0}
              onClick={async () => {
                setMergeSaving(true);
                setMergeFeedback('');
                try {
                  const res = await fetch(
                    `${env.VITE_API_BASE_URL}/admin/public-exam-merges`,
                    {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        id: mergeId || undefined,
                        title: mergeTitle.trim(),
                        description: mergeDescription.trim(),
                        examKind: selectedKind?.kind ?? 'FULL',
                        countryCode: selectedCountry?.code ?? '',
                        categoryId: selectedCategory?.id ?? '',
                        categoryTitle: selectedCategory?.title ?? '',
                        subCategoryId: selectedSubCat?.id ?? '',
                        subCategoryTitle: selectedSubCat?.title ?? '',
                        paperIds: mergePaperIds,
                        status: 'PUBLISHED',
                      }),
                    },
                  );
                  if (!res.ok) throw new Error('Could not save merged exam.');
                  const saved = (await res.json()) as PublicExamMerge;
                  setMergeId(saved.id);
                  setMergeFeedback(
                    `Saved "${saved.title}" (${saved.paperIds.length} papers, ${saved.totalQuestions} Qs).`,
                  );
                  await queryClient.invalidateQueries({
                    queryKey: ['admin-public-exam-merges'],
                  });
                } catch (err) {
                  setMergeFeedback(
                    err instanceof Error ? err.message : 'Could not save merged exam.',
                  );
                } finally {
                  setMergeSaving(false);
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-black px-4 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
            >
              <Save className="h-3.5 w-3.5" />
              {mergeSaving ? 'Saving...' : mergeId ? 'Update Merged Exam' : 'Save Merged Exam'}
            </button>
          </div>

          {publicExamMerges.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-200 pt-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Saved Merged Exams ({publicExamMerges.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {publicExamMerges.map((m) => (
                  <div
                    key={m.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMergeId(m.id);
                        setMergeTitle(m.title);
                        setMergeDescription(m.description);
                        setMergePaperIds(m.paperIds);
                        setMergeFeedback('');
                      }}
                      className="hover:underline"
                    >
                      {m.title} ({m.paperIds.length} papers · {m.totalQuestions} Qs)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(
                          `${env.VITE_API_BASE_URL}/admin/public-exam-merges/${m.id}`,
                          { method: 'DELETE' },
                        );
                        if (mergeId === m.id) {
                          setMergeId('');
                          setMergeTitle('');
                          setMergeDescription('');
                          setMergePaperIds([]);
                        }
                        await queryClient.invalidateQueries({
                          queryKey: ['admin-public-exam-merges'],
                        });
                      }}
                      className="rounded-full p-0.5 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${m.title}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {selectedKind && !selectedPaper && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {PAPER_TYPES.map((paper, idx) => {
            const palettes = [
              { bg: '#DBEAFE', text: '#1D4ED8', desc: 'Word meanings, kanji readings & context drills' },
              { bg: '#DCFCE7', text: '#15803D', desc: 'Sentence patterns, particles & structure tests' },
              { bg: '#EDE9FE', text: '#6D28D2', desc: 'Passages, comprehension & main idea questions' },
              { bg: '#CCFBF1', text: '#0F766E', desc: 'Audio playback prompts & spoken comprehension' },
              { bg: '#FCE7F3', text: '#BE185D', desc: 'Listening or image stimulus with paragraph reply' },
              { bg: '#FEF3C7', text: '#B45309', desc: 'Fast-paced multiple choice exam sets' },
              { bg: '#FFE4E6', text: '#BE123C', desc: 'Structured essay & written response papers' },
            ];
            const pal = palettes[idx % palettes.length]!;
            return (
              <Link
                key={paper.slug}
                to={
                  variant === 'teacher'
                    ? `${examHome}/${paper.slug}`
                    : `/admin/public-exam-management/${selectedKind.slug}/${paper.slug}`
                }
                className="ts-tactile-card group flex flex-col justify-between rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-xs transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-2xl"
                      style={{ backgroundColor: pal.bg, color: pal.text }}
                    >
                      <FileText className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-[#F1F2F6] px-2.5 py-0.5 text-[10px] font-bold text-neutral-600">
                      {paper.type}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-black text-[#111111]">{paper.label}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">{pal.desc}</p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-black/[0.05] pt-3 text-xs font-bold text-[#111111]">
                  <span>Manage papers</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F1F2F6] text-[#111111] transition group-hover:bg-[#111111] group-hover:text-white">
                    →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {selectedKind && selectedPaper && (
        <div className="space-y-5">
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                1. Select Country, Course, Sub-Category &amp; Paper
              </h2>
              {selectedSubCat && (
                <button
                  type="button"
                  onClick={() => {
                    const maxSaved = papersForSelection.reduce(
                      (acc, paper) => Math.max(acc, paper.paperNumber),
                      0,
                    );
                    loadedPaperKeyRef.current = '';
                    setPaperNumber(maxSaved + 1);
                    setSavedNotice(null);
                    setSaveError(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#ADFF2F]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New paper
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Country</span>
                <select
                  value={selectedCountryCode}
                  onChange={(event) => handleSelectCountry(event.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
                >
                  <option value="">-- Select Country --</option>
                  {publishedCountries.map((country) => (
                    <option key={country.id} value={country.code}>
                      {country.flagEmoji ? `${country.flagEmoji} ` : ''}
                      {country.name} ({country.code})
                    </option>
                  ))}
                </select>
              </label>

              {selectedCountry && (
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Course</span>
                  <select
                    value={selectedCategoryId}
                    onChange={(event) => handleSelectCategory(event.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
                  >
                    <option value="">-- Select Course --</option>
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
                </label>
              )}

              {selectedCategory && (
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Course sub-category</span>
                  <select
                    value={selectedSubCatId}
                    onChange={(event) => handleSelectSubCategory(event.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
                  >
                    <option value="">-- Select Sub-Category --</option>
                    {subCategoriesForCategory.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.title}
                      </option>
                    ))}
                  </select>
                  {subCategoriesForCategory.length === 0 && (
                    <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                      No sub-categories in this course yet.
                    </p>
                  )}
                </label>
              )}

              {selectedSubCat && (
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Paper</span>
                  <select
                    value={paperNumber}
                    onChange={(event) => {
                      loadedPaperKeyRef.current = '';
                      setPaperNumber(Math.max(1, Number(event.target.value) || 1));
                      setSavedNotice(null);
                      setSaveError(null);
                    }}
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
                  >
                    {paperChoices.map((number) => {
                      const saved = papersForSelection.find(
                        (paper) => paper.paperNumber === number,
                      );
                      return (
                        <option key={number} value={number}>
                          {saved
                            ? paperDisplayName(saved)
                            : number === paperNumber && paperSettings.title.trim()
                              ? paperSettings.title.trim()
                              : 'New paper'}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}
            </div>

            {papersForSelection.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Saved papers:
                </span>
                {papersForSelection.map((paper) => {
                  const active = paper.paperNumber === paperNumber;
                  const connectedTitles = connectedMergeTitlesByPaperId.get(paper.id) ?? [];
                  return (
                    <span
                      key={paper.id}
                      className={`inline-flex items-center gap-1 rounded-full pl-3 pr-1 py-1 text-xs font-bold ${active ? 'bg-[#ADFF2F] text-black' : 'bg-slate-50 text-slate-700'
                        }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          loadedPaperKeyRef.current = '';
                          setPaperNumber(paper.paperNumber);
                        }}
                      >
                        {paperDisplayName(paper)} ({paper.questions?.length ?? 0}{' '}
                        {(paper.questions?.length ?? 0) === 1 ? 'Q' : 'Qs'})
                      </button>
                      {connectedTitles.length > 0 && (
                        <span
                          title={`Connected to: ${connectedTitles.join(', ')}`}
                          className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white"
                        >
                          Connected
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => openRenamePaper(paper)}
                        aria-label={`Rename ${paperDisplayName(paper)}`}
                        className="rounded-full p-1 hover:bg-black/10"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {variant === 'admin' && (
              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      Exam Merge Order
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Connect multiple public exam papers in order to build one combined exam paper.
                      Connected papers show a Connected badge in their sections.
                    </p>
                  </div>
                  {mergeId && (
                    <button
                      type="button"
                      onClick={() => {
                        setMergeId('');
                        setMergeTitle('');
                        setMergeDescription('');
                        setMergePaperIds([]);
                        setMergeFeedback('');
                      }}
                      className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      + New Merged Exam
                    </button>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={mergeTitle}
                    onChange={(e) => setMergeTitle(e.target.value)}
                    placeholder="Merged exam title (e.g. JLPT N5 Complete Paper 1)"
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
                  />
                  <input
                    value={mergeDescription}
                    onChange={(e) => setMergeDescription(e.target.value)}
                    placeholder="Short description (optional)"
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={mergeAddPaperId}
                    onChange={(e) => setMergeAddPaperId(e.target.value)}
                    className="h-10 min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
                  >
                    <option value="">-- Select a paper to connect --</option>
                    {(papersQuery.data ?? [])
                      .filter((p) => !mergePaperIds.includes(p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.paperType}] {paperDisplayName(p)} ({p.questions?.length ?? 0} Qs)
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!mergeAddPaperId}
                    onClick={() => {
                      if (!mergeAddPaperId || mergePaperIds.includes(mergeAddPaperId)) return;
                      setMergePaperIds((prev) => [...prev, mergeAddPaperId]);
                      setMergeAddPaperId('');
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-black px-4 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Connect Paper
                  </button>
                </div>

                {mergePaperIds.length > 0 && (
                  <div className="space-y-1.5">
                    {mergePaperIds.map((pid, idx) => {
                      const p = (papersQuery.data ?? []).find((item) => item.id === pid);
                      return (
                        <div
                          key={pid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black text-[10px] font-black text-[#ADFF2F]">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-slate-900">
                              {p
                                ? `[${p.paperType}] ${paperDisplayName(p)} (${p.questions?.length ?? 0} Qs)`
                                : pid}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                setMergePaperIds((prev) => {
                                  const next = [...prev];
                                  [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                                  return next;
                                })
                              }
                              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                              aria-label="Move up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === mergePaperIds.length - 1}
                              onClick={() =>
                                setMergePaperIds((prev) => {
                                  const next = [...prev];
                                  [next[idx], next[idx + 1]] = [next[idx + 1]!, next[idx]!];
                                  return next;
                                })
                              }
                              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                              aria-label="Move down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMergePaperIds((prev) => prev.filter((id) => id !== pid))
                              }
                              className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                              aria-label="Remove paper"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700">{mergeFeedback}</span>
                  <button
                    type="button"
                    disabled={mergeSaving || !mergeTitle.trim() || mergePaperIds.length === 0}
                    onClick={async () => {
                      setMergeSaving(true);
                      setMergeFeedback('');
                      try {
                        const res = await fetch(
                          `${env.VITE_API_BASE_URL}/admin/public-exam-merges`,
                          {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              id: mergeId || undefined,
                              title: mergeTitle.trim(),
                              description: mergeDescription.trim(),
                              examKind: selectedKind?.kind ?? 'FULL',
                              countryCode: selectedCountry?.code ?? '',
                              categoryId: selectedCategory?.id ?? '',
                              categoryTitle: selectedCategory?.title ?? '',
                              subCategoryId: selectedSubCat?.id ?? '',
                              subCategoryTitle: selectedSubCat?.title ?? '',
                              paperIds: mergePaperIds,
                              status: 'PUBLISHED',
                            }),
                          },
                        );
                        if (!res.ok) throw new Error('Could not save merged exam.');
                        const saved = (await res.json()) as PublicExamMerge;
                        setMergeId(saved.id);
                        setMergeFeedback(
                          `Saved "${saved.title}" (${saved.paperIds.length} papers, ${saved.totalQuestions} Qs).`,
                        );
                        await queryClient.invalidateQueries({
                          queryKey: ['admin-public-exam-merges'],
                        });
                      } catch (err) {
                        setMergeFeedback(
                          err instanceof Error ? err.message : 'Could not save merged exam.',
                        );
                      } finally {
                        setMergeSaving(false);
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-black px-4 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {mergeSaving
                      ? 'Saving...'
                      : mergeId
                        ? 'Update Merged Exam'
                        : 'Save Merged Exam'}
                  </button>
                </div>

                {publicExamMerges.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-200 pt-3">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Saved Merged Exams ({publicExamMerges.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {publicExamMerges.map((m) => (
                        <div
                          key={m.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-800"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setMergeId(m.id);
                              setMergeTitle(m.title);
                              setMergeDescription(m.description);
                              setMergePaperIds(m.paperIds);
                              setMergeFeedback('');
                            }}
                            className="hover:underline"
                          >
                            {m.title} ({m.paperIds.length} papers · {m.totalQuestions} Qs)
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(
                                `${env.VITE_API_BASE_URL}/admin/public-exam-merges/${m.id}`,
                                { method: 'DELETE' },
                              );
                              if (mergeId === m.id) {
                                setMergeId('');
                                setMergeTitle('');
                                setMergeDescription('');
                                setMergePaperIds([]);
                              }
                              await queryClient.invalidateQueries({
                                queryKey: ['admin-public-exam-merges'],
                              });
                            }}
                            className="rounded-full p-0.5 text-rose-600 hover:bg-rose-50"
                            aria-label={`Delete ${m.title}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {selectedSubCat && (
            <>
              <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                      2. Paper settings
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Set the paper title, the time given to take it, pass mark, and publish status.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-[#F6FDE8] px-3 py-1.5 text-xs font-extrabold text-black">
                    <Clock3 className="h-3.5 w-3.5" />
                    {paperSettings.durationMinutes} min · {questions.length}{' '}
                    {questions.length === 1 ? 'question' : 'questions'} · {totalMarks}{' '}
                    {totalMarks === 1 ? 'mark' : 'marks'}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-bold text-slate-700">
                      Paper title <span className="text-rose-600">*</span>
                    </span>
                    <input
                      value={paperSettings.title}
                      onChange={(event) =>
                        setPaperSettings((current) => ({ ...current, title: event.target.value }))
                      }
                      placeholder="Enter paper title"
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-black"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="text-xs font-bold text-slate-700">Instructions</span>
                    <textarea
                      value={paperSettings.instructions}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          instructions: event.target.value,
                        }))
                      }
                      rows={3}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-black"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">
                      Time to take this paper (minutes) <span className="text-rose-600">*</span>
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={paperSettings.durationMinutes}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          durationMinutes: Math.min(
                            300,
                            Math.max(1, Number(event.target.value) || 1),
                          ),
                        }))
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-800 outline-none focus:border-black"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Pass mark (%)</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={paperSettings.passingScore}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          passingScore: Math.min(100, Math.max(1, Number(event.target.value) || 1)),
                        }))
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-800 outline-none focus:border-black"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">XP reward</span>
                    <input
                      type="number"
                      min={1}
                      value={paperSettings.xpReward}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          xpReward: Math.max(1, Number(event.target.value) || 1),
                        }))
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-800 outline-none focus:border-black"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Status</span>
                    <select
                      value={paperSettings.status}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          status: event.target.value === 'DRAFT' ? 'DRAFT' : 'PUBLISHED',
                        }))
                      }
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold"
                    >
                      <option value="PUBLISHED">Published</option>
                      <option value="DRAFT">Draft</option>
                    </select>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={paperSettings.shuffleQuestions}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          shuffleQuestions: event.target.checked,
                        }))
                      }
                    />
                    Shuffle questions when the student starts
                  </label>
                  <label className="inline-flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={paperSettings.showAnswersAfterSubmit}
                      onChange={(event) =>
                        setPaperSettings((current) => ({
                          ...current,
                          showAnswersAfterSubmit: event.target.checked,
                        }))
                      }
                    />
                    Show correct answers after submit
                  </label>
                </div>
              </div>

              <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                      Bulk Import Questions from JSON
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Upload a JSON file or paste JSON code to create the full question set at once.
                      {isSpokenPaper(selectedPaper.type)
                        ? ' You can still add spoken paragraph questions one by one below.'
                        : ' You can still add MCQ questions one by one below.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setJsonCodeErrors([]);
                        setJsonCodeOpen(true);
                      }}
                      disabled={importPending}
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
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">JSON file name</span>
                    <input
                      type="text"
                      value={jsonSaveFileName}
                      onChange={(event) => setJsonSaveFileName(event.target.value)}
                      placeholder={`${selectedPaper.type}_Paper_${paperNumber}.json`}
                      className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-black"
                    />
                  </label>
                </div>

                <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
                  <div className="block">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">JSON file</span>
                      <JsonFileFormatButton
                        title={
                          isSpokenPaper(selectedPaper.type)
                            ? 'Spoken exam JSON file format'
                            : 'Public exam paper JSON file format'
                        }
                        hint="Copy this format, fill in the paper questions, then upload the JSON file."
                        formatJson={
                          isSpokenPaper(selectedPaper.type)
                            ? PUBLIC_SPOKEN_EXAM_JSON_FORMAT
                            : PUBLIC_EXAM_PAPER_JSON_FORMAT
                        }
                      />
                    </div>
                    <input
                      type="file"
                      accept=".json,application/json"
                      disabled={importPending}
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
                    Replace current paper questions
                  </label>
                </div>

                {importErrors.length > 0 && (
                  <ul className="space-y-1 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700">
                    {importErrors.map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                  </ul>
                )}
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                  <Upload className="h-3.5 w-3.5" />
                  Import saves the full set to this paper automatically.
                  {importFileName ? ` Last file: ${importFileName}.` : ''}
                  {importPending ? ' Importing…' : ''}
                </div>
              </div>

              <div className="space-y-5 rounded-[28px] border border-slate-200 bg-[#F8FAF7] p-4 shadow-sm sm:p-6 lg:p-8">
                <div className="flex flex-wrap items-end justify-between gap-3 px-1 sm:px-2">
                  <div>
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                      3. {currentPaperTitle} questions
                    </h2>
                    <p className="mt-1 text-sm font-semibold text-slate-500">
                      {isSpokenPaper(selectedPaper?.type)
                        ? 'Every question is required. Choose listening or image for each question. The student then writes a paragraph.'
                        : 'Every question is required. Add MCQs one after another, like a form.'}
                    </p>
                  </div>
                  <p className="rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm">
                    {questions.filter((question) => question.required !== false).length} required
                  </p>
                </div>

                {questions.map((question, index) => (
                  <div
                    key={question.id}
                    className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-black text-xs font-black text-[#ADFF2F]">
                          {index + 1}
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-slate-900">
                            Question {index + 1}
                          </p>
                          <p className="text-[11px] font-bold text-rose-600">Required</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveQuestion(index, -1)}
                          disabled={index === 0}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                          aria-label={`Move question ${index + 1} up`}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(index, 1)}
                          disabled={index === questions.length - 1}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                          aria-label={`Move question ${index + 1} down`}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateQuestion(question)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((current) => {
                              const next = current.filter((item) => item.id !== question.id);
                              return next.length > 0 ? next : [emptyMcq(selectedPaper?.type)];
                            })
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-[1fr_120px_140px]">
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">Question type</span>
                        <select
                          value={
                            selectedPaper?.type === 'LISTENING'
                              ? 'LISTENING'
                              : selectedPaper?.type === 'SPOKEN'
                                ? 'SPOKEN'
                                : question.structure
                          }
                          onChange={(event) => {
                            const structure = event.target.value;
                            updateQuestion(question.id, {
                              structure,
                              options:
                                structure === 'WRITING' || structure === 'SPOKEN'
                                  ? []
                                  : question.options.length >= 2
                                    ? question.options
                                    : ['', '', '', ''],
                              wordLimit:
                                structure === 'WRITING' || structure === 'SPOKEN'
                                  ? question.wordLimit || 120
                                  : question.wordLimit,
                            });
                          }}
                          className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
                        >
                          {selectedPaper?.type === 'LISTENING' ? (
                            <option value="LISTENING">Listening MCQ</option>
                          ) : selectedPaper?.type === 'SPOKEN' ? (
                            <option value="SPOKEN">Spoken paragraph</option>
                          ) : (
                            <>
                              <option value="MULTIPLE_CHOICE">Multiple choice</option>
                              <option value="LISTENING">Listening / spoken</option>
                              <option value="WRITING">Writing</option>
                              <option value="FILL_BLANK">Fill blank</option>
                              <option value="TRUE_FALSE">True / False</option>
                            </>
                          )}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">Marks</span>
                        <input
                          type="number"
                          min={1}
                          value={question.marks ?? 1}
                          onChange={(event) =>
                            updateQuestion(question.id, {
                              marks: Math.max(1, Number(event.target.value) || 1),
                            })
                          }
                          className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
                        />
                      </label>
                      <label className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={question.required !== false}
                          onChange={(event) =>
                            updateQuestion(question.id, { required: event.target.checked })
                          }
                        />
                        Required
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        Question <span className="text-rose-600">*</span>
                      </span>
                      <textarea
                        value={question.prompt}
                        onChange={(event) =>
                          updateQuestion(question.id, { prompt: event.target.value })
                        }
                        placeholder="Type the question"
                        rows={2}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-black"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        Japanese / display text (optional)
                      </span>
                      <input
                        value={question.japaneseText ?? ''}
                        onChange={(event) =>
                          updateQuestion(question.id, { japaneseText: event.target.value })
                        }
                        placeholder="わたし（　）学生です。"
                        className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                      />
                    </label>

                    {selectedPaper?.type === 'SPOKEN' && (
                      <div className="rounded-2xl border border-slate-200 bg-white p-4">
                        <p className="text-xs font-bold text-slate-700">
                          Question type for the student
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-slate-500">
                          Choose one: listen, or look at the image. Then the student writes a
                          paragraph.
                        </p>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(question.id, {
                                spokenStimulus: 'LISTENING',
                                imageDataUrl: '',
                              })
                            }
                            className={`rounded-2xl px-4 py-3 text-left text-xs font-extrabold ${spokenStimulusOf(question) === 'LISTENING'
                                ? 'bg-[#11183C] text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                          >
                            Listen
                            <span className="mt-1 block text-[11px] font-semibold opacity-80">
                              The student listens, then writes a paragraph.
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(question.id, {
                                spokenStimulus: 'IMAGE',
                                audioText: '',
                              })
                            }
                            className={`rounded-2xl px-4 py-3 text-left text-xs font-extrabold ${spokenStimulusOf(question) === 'IMAGE'
                                ? 'bg-[#11183C] text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                          >
                            Look at the image
                            <span className="mt-1 block text-[11px] font-semibold opacity-80">
                              The student looks at the picture, then writes a paragraph.
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {(question.structure === 'LISTENING' ||
                      selectedPaper?.type === 'LISTENING' ||
                      (selectedPaper?.type === 'SPOKEN' &&
                        spokenStimulusOf(question) === 'LISTENING')) && (
                      <label className="block rounded-2xl bg-[#F6FDE8] p-4">
                        <span className="text-xs font-bold text-slate-700">
                          {selectedPaper?.type === 'SPOKEN'
                            ? 'Listening / audio text'
                            : 'Audio / spoken text'}
                        </span>
                        {selectedPaper?.type === 'SPOKEN' && (
                          <p className="mt-1 text-[11px] font-semibold text-slate-500">
                            The student listens to this, then writes a paragraph.
                          </p>
                        )}
                        <input
                          value={question.audioText ?? ''}
                          onChange={(event) =>
                            updateQuestion(question.id, { audioText: event.target.value })
                          }
                          placeholder="おはようございます"
                          className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                        />
                      </label>
                    )}

                    {(selectedPaper?.type === 'LISTENING' ||
                      (selectedPaper?.type === 'SPOKEN' &&
                        spokenStimulusOf(question) === 'IMAGE')) && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-slate-700">
                              {selectedPaper?.type === 'SPOKEN'
                                ? 'Question image'
                                : 'Listening image'}
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-slate-500">
                              {selectedPaper?.type === 'SPOKEN'
                                ? 'Add a large picture. The student looks at it, then writes a paragraph. Large files are compressed for storage, and the picture stays clear.'
                                : 'Add a large picture so the listener can see what the listening is about. Large files are compressed for storage, and the picture stays clear.'}
                            </p>
                          </div>
                          {question.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => updateQuestion(question.id, { imageDataUrl: '' })}
                              className="rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-white"
                            >
                              Remove image
                            </button>
                          )}
                        </div>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              event.target.value = '';
                              if (!file) return;
                              void compressListeningImage(file)
                                .then((imageDataUrl) => {
                                  updateQuestion(question.id, { imageDataUrl });
                                  setSaveError(null);
                                })
                                .catch((error: unknown) => {
                                  setSaveError(error instanceof Error ? error.message : 'Could not add that image.');
                                });
                            }}
                            className="mt-3 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#ADFF2F]"
                          />
                          {question.imageDataUrl && (
                            <img
                              src={question.imageDataUrl}
                              alt={
                                selectedPaper?.type === 'SPOKEN'
                                  ? `Spoken exam scene for question ${index + 1}`
                                  : `Listening scene for question ${index + 1}`
                              }
                              className="mt-3 max-h-[420px] w-full rounded-2xl border border-slate-200 bg-white object-contain"
                            />
                          )}
                      </div>
                    )}

                    {selectedPaper?.type === 'SPOKEN' ||
                      (selectedPaper?.type !== 'LISTENING' && question.structure === 'WRITING') ? (
                      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div>
                          <p className="text-xs font-bold text-slate-700">Paragraph answer</p>
                          <p className="mt-1 text-[11px] font-semibold text-slate-500">
                            After listening, or after looking at the image, the student writes the
                            answer as a paragraph.
                          </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                          <label className="block">
                            <span className="text-xs font-bold text-slate-700">Word limit</span>
                            <input
                              type="number"
                              min={1}
                              value={question.wordLimit ?? 120}
                              onChange={(event) =>
                                updateQuestion(question.id, {
                                  wordLimit: Math.max(1, Number(event.target.value) || 120),
                                })
                              }
                              className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-bold text-slate-700">
                              Model answer (optional)
                            </span>
                            <textarea
                              value={question.modelAnswer ?? ''}
                              onChange={(event) =>
                                updateQuestion(question.id, { modelAnswer: event.target.value })
                              }
                              rows={4}
                              placeholder="Write a sample paragraph answer"
                              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-black"
                            />
                          </label>
                        </div>
                        <textarea
                          readOnly
                          rows={4}
                          placeholder="Student writes the paragraph answer here"
                          className="w-full rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-slate-500"
                        />
                      </div>
                    ) : selectedPaper?.type !== 'LISTENING' &&
                      question.structure === 'TRUE_FALSE' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-700">Correct answer</span>
                        {[true, false].map((value) => (
                          <button
                            key={String(value)}
                            type="button"
                            onClick={() => updateQuestion(question.id, { correctBoolean: value })}
                            className={`rounded-xl px-4 py-2 text-xs font-bold ${question.correctBoolean === value
                                ? 'bg-[#63BF47] text-white'
                                : 'bg-slate-100 text-slate-700'
                              }`}
                          >
                            {value ? 'True' : 'False'}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700">
                            Answers <span className="text-rose-600">*</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuestion(question.id, { options: [...question.options, ''] })
                            }
                            className="text-xs font-bold text-black hover:underline"
                          >
                            + Add option
                          </button>
                        </div>
                        {question.options.map((option, optionIndex) => {
                          const isCorrect = question.correctOptionIndex === optionIndex;
                          return (
                            <div
                              key={`${question.id}-opt-${optionIndex}`}
                              className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${
                                isCorrect
                                  ? 'border-[#63BF47] bg-emerald-50/70'
                                  : 'border-slate-200 bg-slate-50'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`correct-${question.id}`}
                                checked={isCorrect}
                                onChange={() =>
                                  updateQuestion(question.id, { correctOptionIndex: optionIndex })
                                }
                                aria-label={`Mark option ${optionIndex + 1} as correct`}
                              />
                              <input
                                value={option}
                                onChange={(event) => {
                                  const nextOptions = [...question.options];
                                  nextOptions[optionIndex] = event.target.value;
                                  updateQuestion(question.id, { options: nextOptions });
                                }}
                                placeholder={`Option ${optionIndex + 1}`}
                                className="h-9 flex-1 rounded-lg bg-transparent px-1 text-sm outline-none"
                              />
                              {isCorrect && (
                                <span className="rounded-full bg-[#63BF47] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  Correct
                                </span>
                              )}
                              {question.options.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextOptions = question.options.filter(
                                      (_, idx) => idx !== optionIndex,
                                    );
                                    const nextCorrect =
                                      question.correctOptionIndex === optionIndex
                                        ? 0
                                        : question.correctOptionIndex > optionIndex
                                          ? question.correctOptionIndex - 1
                                          : question.correctOptionIndex;
                                    updateQuestion(question.id, {
                                      options: nextOptions,
                                      correctOptionIndex: nextCorrect,
                                    });
                                  }}
                                  className="rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 hover:bg-white"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">
                        Explanation (optional)
                      </span>
                      <textarea
                        value={question.explanation ?? ''}
                        onChange={(event) =>
                          updateQuestion(question.id, { explanation: event.target.value })
                        }
                        rows={2}
                        className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-black"
                      />
                    </label>
                    {variant === 'teacher' && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                        <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
                          <input
                            type="checkbox"
                            checked={Boolean(question.briefExplanation)}
                            onChange={(event) =>
                              updateQuestion(question.id, {
                                briefExplanation: event.target.checked,
                              })
                            }
                          />
                          Brief explanation
                        </label>
                        <p className="mt-1 text-xs text-slate-500">
                          Tick this to write a full theory explanation like Admin Create Theory. The
                          theory connects to this question and saves in Theory Library.
                        </p>
                        {question.briefExplanation &&
                          selectedCountry &&
                          selectedCategory &&
                          selectedSubCat && (
                            <TeacherQuestionTheoryEditor
                              questionId={question.id}
                              theoryId={question.explanationTheoryId}
                              paperTitle={paperSettings.title}
                              paperType={selectedPaper?.type ?? ''}
                              countryCode={selectedCountry.code}
                              categoryId={selectedCategory.id}
                              categoryTitle={selectedCategory.title}
                              subCategoryId={selectedSubCat.id}
                              subCategoryTitle={selectedSubCat.title}
                              onDraft={(draft) =>
                                updateQuestion(question.id, {
                                  explanationTheoryTitle: draft.title,
                                  explanationTheorySummary: draft.summary,
                                  explanationTheoryHtml: draft.documentHtml,
                                })
                              }
                              onSaved={(theory) =>
                                updateQuestion(question.id, {
                                  briefExplanation: true,
                                  explanationTheoryId: theory.id,
                                  explanationTheoryTitle: theory.title,
                                  explanationTheorySummary: theory.summary,
                                  explanationTheoryHtml: theory.documentHtml,
                                })
                              }
                            />
                          )}
                      </div>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setQuestions((current) => [...current, emptyMcq(selectedPaper?.type)])
                  }
                  className="inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-800 hover:border-black"
                >
                  <Plus className="h-4 w-4" />
                  Add question
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {jsonCodeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="public-exam-json-code-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="public-exam-json-code-title"
                  className="text-sm font-extrabold text-slate-900"
                >
                  JSON code
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Paste the full JSON for {currentPaperTitle}, then Save and Run.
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
              placeholder='Paste JSON here, for example { "questions": [ ... ] }'
              spellCheck={false}
              className="mt-4 min-h-[320px] max-h-[50vh] w-full flex-1 resize-y overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs text-slate-800 outline-none focus:border-black"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={importReplaceExisting}
                  onChange={(event) => setImportReplaceExisting(event.target.checked)}
                />
                Replace current paper questions
              </label>
              <button
                type="button"
                onClick={() =>
                  setJsonCodeText(
                    JSON.stringify(
                      selectedPaper?.type === 'SPOKEN'
                        ? SAMPLE_PUBLIC_SPOKEN_EXAM_JSON
                        : SAMPLE_EXAM_QUESTIONS_JSON,
                      null,
                      2,
                    ),
                  )
                }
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
                onClick={() => {
                  void applyImportedQuestionsJson(jsonCodeText, 'JSON code').then((ok) => {
                    if (ok) setJsonCodeOpen(false);
                  });
                }}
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

      {renamePaper && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          onClick={() => {
            if (!renamePending) setRenamePaper(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-paper-title"
            className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="rename-paper-title" className="text-base font-extrabold text-slate-900">
                  Rename paper
                </h2>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Change the saved name for {paperDisplayName(renamePaper)}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRenamePaper(null)}
                disabled={renamePending}
                aria-label="Close rename paper"
                className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="mt-4 block">
              <span className="text-xs font-bold text-slate-700">Paper name</span>
              <input
                value={renameTitle}
                onChange={(event) => setRenameTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void saveRenamedPaper();
                  }
                }}
                maxLength={160}
                autoFocus
                className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800 outline-none focus:border-black"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamePaper(null)}
                disabled={renamePending}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void saveRenamedPaper()}
                disabled={renamePending || !renameTitle.trim()}
                className="rounded-xl bg-black px-4 py-2 text-xs font-bold text-[#ADFF2F] hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {renamePending ? 'Saving…' : 'Save name'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
