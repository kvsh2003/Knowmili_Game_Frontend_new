import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Edit3,
  GraduationCap,
  Languages,
  Mic,
  Palette,
  Plus,
  Save,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import type { AlphabetPracticeRecord } from '@/features/admin-courses/AdminAlphabetPracticePage';
import type { ReadingPracticeRecord } from '@/features/courses/readingPracticeShared';
import {
  COLOR_PRESETS,
  DEFAULT_ICON_BY_NODE_TYPE,
  GamePathNodeIcon,
  LearningPathNodeIcon,
  NODE_CONTENT_TYPE_OPTIONS,
  NODE_TYPE_OPTIONS,
  OFFSET_PRESETS,
  broadcastLearningPathUpdate,
  resolveNodeContentType,
  resolveNodeIconKey,
  subscribeLearningPathUpdates,
  type LearningPathContentType,
  skipNodeOffsetPx,
  type LearningPathNode,
  type LearningPathNodeType,
  type LearningPathRecord,
  type LearningPathSkipNode,
} from '@/features/learning-guide/learningPathShared';
import { alphabetNodeIconKey } from '@/features/learning-guide/learningPathNodeIcons';
import { NodeIconPicker } from '@/features/admin-learning-paths/NodeIconPicker';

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

interface ExamLevelOption {
  id: string;
  subCategoryId: string;
  subCategoryTitle?: string;
  levelNumber: number;
  levelTitle: string;
  xpReward: number;
  questions?: Array<unknown>;
}

interface TheoryCatalogOption {
  id: string;
  code: string;
  title: string;
  category: string;
  summary?: string;
}

interface SkipPaperOption {
  id: string;
  title: string;
  examKind: string;
  paperType: string;
  passingScore: number;
  durationMinutes: number;
  xpReward: number;
  status: string;
  subCategoryId: string;
}

interface MergedExamOption {
  id: string;
  title: string;
  paperIds: string[];
  totalQuestions: number;
  totalMinutes: number;
}

const AVAILABLE_GAMES = [
  { id: 'HIRAGANA', title: 'Hiragana Sakura Match', category: 'Hiragana · 46 Kana' },
  { id: 'KATAKANA', title: 'Katakana Sakura Match', category: 'Katakana · 46 Kana' },
  { id: 'KANJI_FALLING', title: 'Kanji Falling Match', category: 'Kanji · Falling Blocks' },
  { id: 'SPACE_SHOOTER', title: 'Galaxy Space Shooter', category: 'Arcade · Space Shooter' },
  { id: 'TRAFFIC_RACER', title: 'Turbo Traffic Racer', category: 'Arcade · Racing' },
  { id: 'NINJA_QUEST', title: 'Ninja Jungle Quest', category: 'Story · Action Adventure' },
];

const EMPTY_NODE: Omit<LearningPathNode, 'id'> = {
  levelNumber: 1,
  title: '',
  contentType: 'exam_level',
  nodeType: 'lesson',
  nodeIcon: 'star',
  examSubCategoryId: '',
  examSubCategoryTitle: '',
  examLevelId: '',
  alphabetPracticeId: '',
  alphabetPracticeTitle: '',
  alphabetSubTopicId: '',
  alphabetSubTopicTitle: '',
  readingPracticeId: '',
  readingPracticeTitle: '',
  theoryId: '',
  theoryTitle: '',
  xp: 15,
  nodeColor: '#58CC02',
  offsetPx: 0,
};

function formatNodeLinkSummary(node: LearningPathNode): string {
  const ct = resolveNodeContentType(node);
  if (ct === 'alphabet') {
    const base = node.alphabetPracticeTitle || 'Alphabet';
    return node.alphabetSubTopicTitle ? `ALPHABET • ${base} (${node.alphabetSubTopicTitle})` : `ALPHABET • ${base}`;
  }
  if (ct === 'reading') {
    return `VOICE READING${node.readingPracticeTitle ? ` • ${node.readingPracticeTitle}` : ''}`;
  }
  if (ct === 'theory') {
    return `THEORY${node.theoryTitle ? ` • ${node.theoryTitle}` : ''}`;
  }
  return `EXAM LEVEL ${node.levelNumber}${node.examSubCategoryTitle ? ` • ${node.examSubCategoryTitle}` : ''}`;
}

export function AdminCreateLearningPathPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const editId = searchParams.get('id') ?? '';
  const templateId = searchParams.get('templateId') ?? '';
  const requestedSubCategoryId = searchParams.get('subCategoryId') ?? '';

  const { data: categories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [], isFetched: pagesFetched } = useQuery<CategoryPageOption[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageOption[];
    },
  });

  const { data: examLevels = [] } = useQuery<ExamLevelOption[]>({
    queryKey: ['admin-exam-levels'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load exam levels');
      return (await res.json()) as ExamLevelOption[];
    },
  });

  const { data: alphabetPractices = [] } = useQuery<AlphabetPracticeRecord[]>({
    queryKey: ['admin-foundation-alphabet'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as AlphabetPracticeRecord[];
    },
  });

  const { data: readingPractices = [] } = useQuery<ReadingPracticeRecord[]>({
    queryKey: ['admin-foundation-reading'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/reading-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as ReadingPracticeRecord[];
    },
  });

  const { data: theoryOptions = [] } = useQuery<TheoryCatalogOption[]>({
    queryKey: ['catalog-theory-options'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/theory`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as TheoryCatalogOption[];
    },
  });

  const { data: mergedExamOptions = [] } = useQuery<MergedExamOption[]>({
    queryKey: ['admin-public-exam-merges'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/public-exam-merges`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as MergedExamOption[];
    },
  });

  const { data: existingPaths = [], isFetched: pathsFetched } = useQuery<LearningPathRecord[]>({
    queryKey: ['admin-learning-paths'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load learning paths');
      return (await res.json()) as LearningPathRecord[];
    },
  });

  useEffect(() => {
    return subscribeLearningPathUpdates(() => {
      void queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
    });
  }, [queryClient]);

  const subCategoryOptions = useMemo(() => {
    const items: Array<{ id: string; title: string; categoryId: string; categoryTitle: string }> =
      [];
    const seen = new Set<string>();
    for (const page of categoryPages) {
      const matchedCat = categories.find(
        (c) => c.id === page.categoryId || c.ctaLink === page.targetRoute,
      );
      for (const sub of page.subCategories ?? []) {
        if (!sub.id || seen.has(sub.id)) continue;
        seen.add(sub.id);
        items.push({
          id: sub.id,
          title: sub.title,
          categoryId: matchedCat?.id ?? page.categoryId ?? '',
          categoryTitle: matchedCat?.title ?? page.heading ?? page.targetRoute,
        });
      }
    }
    // Also include any subCategoryIds that exist in examLevels even if their page wasn't configured yet
    for (const lvl of examLevels) {
      if (!lvl.subCategoryId || seen.has(lvl.subCategoryId)) continue;
      seen.add(lvl.subCategoryId);
      items.push({
        id: lvl.subCategoryId,
        title: lvl.subCategoryTitle || lvl.subCategoryId,
        categoryId: '',
        categoryTitle: 'Exam Course',
      });
    }
    return items;
  }, [categories, categoryPages, examLevels]);

  const [pathId, setPathId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [filterCountryId, setFilterCountryId] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [countriesList, setCountriesList] = useState<Array<{ id: string; title?: string; name?: string }>>([]);
  const [categoriesList, setCategoriesList] = useState<Array<{ id: string; title?: string; name?: string; countryId?: string }>>([]);

  useEffect(() => {
    void fetch(`${env.VITE_API_BASE_URL}/admin/countries`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setCountriesList(d))
      .catch(() => {});
    void fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setCategoriesList(d))
      .catch(() => {});
  }, []);
  const [themeColor, setThemeColor] = useState('#000000');
  const [accentColor, setAccentColor] = useState('#58CC02');
  const [status, setStatus] = useState('PUBLISHED');
  const [isTemplate, setIsTemplate] = useState(false);
  const [nodes, setNodes] = useState<LearningPathNode[]>([]);

  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [gameSearch, setGameSearch] = useState('');
  const [draftNode, setDraftNode] = useState<Omit<LearningPathNode, 'id'>>(EMPTY_NODE);
  const [skipEditorNodeId, setSkipEditorNodeId] = useState<string | null>(null);
  const [skipPaperId, setSkipPaperId] = useState('');
  const [skipTitle, setSkipTitle] = useState('Skip exam');
  const [insertAtStep, setInsertAtStep] = useState<number>(-1);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [checkingLessonNode, setCheckingLessonNode] = useState<LearningPathNode | null>(null);

  const { data: skipPapers = [] } = useQuery<SkipPaperOption[]>({
    queryKey: ['admin-public-exam-papers-for-path', subCategoryId],
    enabled: Boolean(subCategoryId),
    queryFn: async () => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/admin/public-exam-papers?subCategoryId=${encodeURIComponent(subCategoryId)}`,
        { cache: 'no-store' },
      );
      if (!res.ok) return [];
      const list = (await res.json()) as SkipPaperOption[];
      return list.filter((paper) => paper.status !== 'DRAFT');
    },
  });

  const hydratedKeyRef = useRef<string | null>(null);

  const buildFreshDraftNode = (nextSubId: string, nextAccent: string, nextLevelNum: number) => {
    const sub = subCategoryOptions.find((s) => s.id === nextSubId);
    const matchingLevel = examLevels
      .filter((l) => l.subCategoryId === nextSubId)
      .sort((a, b) => a.levelNumber - b.levelNumber)
      .find((l) => l.levelNumber === nextLevelNum);
    return {
      ...EMPTY_NODE,
      nodeColor: nextAccent,
      examSubCategoryId: nextSubId,
      examSubCategoryTitle: sub?.title ?? '',
      examLevelId: matchingLevel?.id ?? '',
      levelNumber: matchingLevel?.levelNumber ?? nextLevelNum,
    };
  };

  const loadSubCategoryState = (
    nextSubId: string,
    pathsList: LearningPathRecord[],
    preserveTemplateNodes = false,
  ) => {
    setSubCategoryId(nextSubId);
    setEditingNodeId(null);
    setInsertAtStep(-1);
    setSavedNotice(null);
    setSaveError(null);

    const sub = subCategoryOptions.find((s) => s.id === nextSubId);
    const existingForSub = nextSubId
      ? pathsList.find((p) => !p.isTemplate && p.subCategoryId === nextSubId)
      : undefined;

    if (preserveTemplateNodes) {
      setPathId(existingForSub?.id ?? '');
      setCategoryId(sub?.categoryId ?? existingForSub?.categoryId ?? '');
      if (sub && !title.trim()) {
        setTitle(`${sub.title} Learning Path`);
      }
      return;
    }

    if (existingForSub) {
      const nextAccent = existingForSub.accentColor || '#58CC02';
      const nextNodes = existingForSub.nodes ?? [];
      setPathId(existingForSub.id);
      setTitle(existingForSub.title);
      setDescription(existingForSub.description ?? '');
      setCategoryId(existingForSub.categoryId || sub?.categoryId || '');
      setThemeColor(existingForSub.themeColor || '#000000');
      setAccentColor(nextAccent);
      setStatus(existingForSub.status ?? 'PUBLISHED');
      setIsTemplate(false);
      setNodes(nextNodes);
      setDraftNode(buildFreshDraftNode(nextSubId, nextAccent, nextNodes.length + 1));
    } else {
      setPathId('');
      setCategoryId(sub?.categoryId ?? '');
      setTitle(sub ? `${sub.title} Learning Path` : '');
      setDescription('');
      setStatus('PUBLISHED');
      setIsTemplate(false);
      setNodes([]);
      setDraftNode(buildFreshDraftNode(nextSubId, accentColor, 1));
    }
  };

  useEffect(() => {
    if (!pathsFetched || !pagesFetched) return;
    const routeKey = `${editId}|${templateId}|${requestedSubCategoryId}|${subCategoryOptions.length > 0 ? 'ready' : 'empty'}`;
    if (hydratedKeyRef.current === routeKey) return;

    if (editId) {
      const found = existingPaths.find((p) => p.id === editId);
      if (found) {
        const nextAccent = found.accentColor || '#58CC02';
        const nextNodes = found.nodes ?? [];
        const subId = found.subCategoryId ?? '';
        setPathId(found.id);
        setTitle(found.title);
        setDescription(found.description ?? '');
        setCategoryId(found.categoryId ?? '');
        setSubCategoryId(subId);
        setThemeColor(found.themeColor || '#000000');
        setAccentColor(nextAccent);
        setStatus(found.status ?? 'PUBLISHED');
        setIsTemplate(Boolean(found.isTemplate));
        setNodes(nextNodes);
        setEditingNodeId(null);
        setDraftNode(buildFreshDraftNode(subId, nextAccent, nextNodes.length + 1));
        hydratedKeyRef.current = routeKey;
      }
      return;
    }

    if (templateId) {
      const tpl = existingPaths.find((p) => p.id === templateId);
      if (tpl) {
        const defaultSubId = requestedSubCategoryId || subCategoryOptions[0]?.id || '';
        const matchedExisting = defaultSubId
          ? existingPaths.find((p) => !p.isTemplate && p.subCategoryId === defaultSubId)
          : undefined;
        const matchedSub = subCategoryOptions.find((s) => s.id === defaultSubId);
        const nextAccent = tpl.accentColor || '#58CC02';
        const clonedNodes = (tpl.nodes ?? []).map((n, idx) => ({
          ...n,
          id: `node-${Date.now()}-${idx}`,
        }));
        setPathId(matchedExisting?.id ?? '');
        setSubCategoryId(defaultSubId);
        setCategoryId(matchedSub?.categoryId ?? '');
        setTitle(tpl.title.replace(/\s*\(Template\)$/i, ''));
        setDescription(tpl.description ?? '');
        setThemeColor(tpl.themeColor || '#000000');
        setAccentColor(nextAccent);
        setStatus('PUBLISHED');
        setIsTemplate(false);
        setNodes(clonedNodes);
        setEditingNodeId(null);
        setDraftNode(buildFreshDraftNode(defaultSubId, nextAccent, clonedNodes.length + 1));
        hydratedKeyRef.current = routeKey;
      }
      return;
    }

    const initialSubId = requestedSubCategoryId || '';
    if (initialSubId) {
      loadSubCategoryState(initialSubId, existingPaths, false);
    }
    hydratedKeyRef.current = routeKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editId,
    existingPaths,
    pagesFetched,
    pathsFetched,
    requestedSubCategoryId,
    subCategoryOptions,
    templateId,
  ]);

  const selectedSub = subCategoryOptions.find((s) => s.id === subCategoryId) ?? null;
  const selectedCat = categories.find((c) => c.id === categoryId) ?? null;

  // Exam levels for the path's own sub-category (for 1-click Auto-Import)
  const levelsForPathSub = useMemo(
    () =>
      examLevels
        .filter((l) => l.subCategoryId === subCategoryId)
        .sort((a, b) => a.levelNumber - b.levelNumber),
    [examLevels, subCategoryId],
  );

  // Active Content Type of the draft node
  const activeContentType: LearningPathContentType = resolveNodeContentType(draftNode);

  // Exam levels for whichever Exam Course is selected inside the Node Editor
  const activeExamSubId = draftNode.examSubCategoryId || subCategoryId;
  const levelsForSelectedNodeExam = useMemo(
    () =>
      examLevels
        .filter((l) => l.subCategoryId === activeExamSubId)
        .sort((a, b) => a.levelNumber - b.levelNumber),
    [activeExamSubId, examLevels],
  );

  // Selected Alphabet Practice & its Sub-Topics inside the Node Editor
  const selectedAlphabetObj = useMemo(
    () => alphabetPractices.find((a) => a.id === draftNode.alphabetPracticeId) ?? null,
    [alphabetPractices, draftNode.alphabetPracticeId],
  );

  // Selected Reading Practice inside the Node Editor
  const selectedReadingObj = useMemo(
    () => readingPractices.find((r) => r.id === draftNode.readingPracticeId) ?? null,
    [draftNode.readingPracticeId, readingPractices],
  );

  const handleSelectSubCategory = (nextSubId: string) => {
    loadSubCategoryState(nextSubId, existingPaths, Boolean(templateId));
  };

  const handleAutoImportLevels = () => {
    if (levelsForPathSub.length === 0) return;
    const snakeOffsets = [0, -44, -72, -44, 0, 44, 72, 44];
    const imported: LearningPathNode[] = levelsForPathSub.map((lvl, idx) => {
      const nodeType: LearningPathNodeType =
        idx === levelsForPathSub.length - 1 ? 'checkpoint' : 'lesson';
      return {
        id: `node-${Date.now()}-${idx}`,
        levelNumber: lvl.levelNumber,
        title: lvl.levelTitle,
        contentType: 'exam_level',
        nodeType,
        nodeIcon: DEFAULT_ICON_BY_NODE_TYPE[nodeType],
        examSubCategoryId: lvl.subCategoryId,
        examSubCategoryTitle: selectedSub?.title ?? lvl.subCategoryTitle ?? '',
        examLevelId: lvl.id,
        xp: lvl.xpReward ?? 15,
        nodeColor: accentColor,
        offsetPx: snakeOffsets[idx % snakeOffsets.length] ?? 0,
      };
    });
    setNodes(imported);
    setEditingNodeId(null);
    setDraftNode(buildFreshDraftNode(subCategoryId, accentColor, imported.length + 1));
  };

  const handleSwitchContentType = (nextContentType: LearningPathContentType) => {
    setSaveError(null);

    if (nextContentType === 'exam_level') {
      const targetExamSubId = draftNode.examSubCategoryId || subCategoryId || subCategoryOptions[0]?.id || '';
      const targetExamSub = subCategoryOptions.find((s) => s.id === targetExamSubId);
      const examLvls = examLevels
        .filter((l) => l.subCategoryId === targetExamSubId)
        .sort((a, b) => a.levelNumber - b.levelNumber);
      const pickedLvl = examLvls[0] ?? null;
      setDraftNode((prev) => ({
        ...prev,
        contentType: 'exam_level',
        nodeType: 'lesson',
        nodeIcon: 'star',
        examSubCategoryId: targetExamSubId,
        examSubCategoryTitle: targetExamSub?.title ?? '',
        examLevelId: pickedLvl?.id ?? '',
        levelNumber: pickedLvl?.levelNumber ?? prev.levelNumber ?? 1,
        title: pickedLvl ? pickedLvl.levelTitle : prev.title,
        xp: pickedLvl?.xpReward ?? 15,
        alphabetPracticeId: '',
        alphabetPracticeTitle: '',
        alphabetSubTopicId: '',
        alphabetSubTopicTitle: '',
        readingPracticeId: '',
        readingPracticeTitle: '',
        theoryId: '',
        theoryTitle: '',
      }));
      return;
    }

    if (nextContentType === 'alphabet') {
      const firstAlpha = alphabetPractices[0] ?? null;
      const alphaName = firstAlpha ? firstAlpha.cardTitle || firstAlpha.title : '';
      setDraftNode((prev) => ({
        ...prev,
        contentType: 'alphabet',
        nodeType: 'alphabet',
        nodeIcon: alphabetNodeIconKey(firstAlpha?.scriptName, alphaName),
        alphabetPracticeId: firstAlpha?.id ?? '',
        alphabetPracticeTitle: firstAlpha?.scriptName || alphaName,
        alphabetSubTopicId: '',
        alphabetSubTopicTitle: '',
        title: alphaName || prev.title,
        xp: firstAlpha?.xpReward ?? 15,
        nodeColor: firstAlpha?.accentColor || prev.nodeColor,
        examLevelId: '',
        readingPracticeId: '',
        readingPracticeTitle: '',
        theoryId: '',
        theoryTitle: '',
      }));
      return;
    }

    if (nextContentType === 'reading') {
      const firstReading = readingPractices[0] ?? null;
      setDraftNode((prev) => ({
        ...prev,
        contentType: 'reading',
        nodeType: 'reading',
        nodeIcon: 'mic',
        readingPracticeId: firstReading?.id ?? '',
        readingPracticeTitle: firstReading?.title ?? '',
        title: firstReading ? firstReading.title : prev.title,
        xp: firstReading?.xpReward ?? 20,
        nodeColor: firstReading?.accentColor || prev.nodeColor,
        examLevelId: '',
        alphabetPracticeId: '',
        alphabetPracticeTitle: '',
        alphabetSubTopicId: '',
        alphabetSubTopicTitle: '',
        theoryId: '',
        theoryTitle: '',
      }));
      return;
    }

    if (nextContentType === 'theory') {
      const firstTheory = theoryOptions[0] ?? null;
      setDraftNode((prev) => ({
        ...prev,
        contentType: 'theory',
        nodeType: 'theory',
        nodeIcon: 'book',
        theoryId: firstTheory?.id ?? '',
        theoryTitle: firstTheory?.title ?? '',
        title: firstTheory ? firstTheory.title : prev.title,
        xp: 15,
        examLevelId: '',
        alphabetPracticeId: '',
        alphabetPracticeTitle: '',
        alphabetSubTopicId: '',
        alphabetSubTopicTitle: '',
        readingPracticeId: '',
        readingPracticeTitle: '',
      }));
    }

    if (nextContentType === 'merged_exam') {
      const firstMerged = mergedExamOptions[0] ?? null;
      setDraftNode((prev) => ({
        ...prev,
        contentType: 'merged_exam',
        nodeType: 'checkpoint',
        nodeIcon: 'target',
        mergedExamId: firstMerged?.id ?? '',
        mergedExamTitle: firstMerged?.title ?? '',
        title: firstMerged ? firstMerged.title : prev.title,
        xp: 50,
        examLevelId: '',
        alphabetPracticeId: '',
        alphabetPracticeTitle: '',
        alphabetSubTopicId: '',
        alphabetSubTopicTitle: '',
        readingPracticeId: '',
        readingPracticeTitle: '',
        theoryId: '',
        theoryTitle: '',
      }));
    }

    if (nextContentType === 'game') {
      const firstGame = AVAILABLE_GAMES[0]!;
      setDraftNode((prev) => ({
        ...prev,
        contentType: 'game',
        nodeType: 'practice',
        nodeIcon: 'sparkles',
        gameId: firstGame.id,
        gameTitle: firstGame.title,
        title: firstGame.title,
        xp: 25,
        examLevelId: '',
        alphabetPracticeId: '',
        alphabetPracticeTitle: '',
        alphabetSubTopicId: '',
        alphabetSubTopicTitle: '',
        readingPracticeId: '',
        readingPracticeTitle: '',
        theoryId: '',
        theoryTitle: '',
        mergedExamId: '',
        mergedExamTitle: '',
      }));
    }
  };

  const buildNormalizedNodePayload = (
    raw: Omit<LearningPathNode, 'id'>,
  ): Omit<LearningPathNode, 'id'> => {
    const ct = resolveNodeContentType(raw);
    const examSubId = raw.examSubCategoryId || subCategoryId;
    const matchedExamSub = subCategoryOptions.find((s) => s.id === examSubId);
    const matchedAlpha = alphabetPractices.find((a) => a.id === raw.alphabetPracticeId);
    const matchedSubTopic = (matchedAlpha?.subTopics ?? []).find(
      (st) => st.id === raw.alphabetSubTopicId,
    );
    const matchedReading = readingPractices.find((r) => r.id === raw.readingPracticeId);
    const matchedTheory = theoryOptions.find((t) => t.id === raw.theoryId);

    return {
      levelNumber: Math.max(1, Number(raw.levelNumber) || 1),
      title: raw.title.trim(),
      contentType: ct,
      nodeType: raw.nodeType,
      nodeIcon: resolveNodeIconKey(raw.nodeType, raw.nodeIcon),
      examSubCategoryId: ct === 'exam_level' ? examSubId : undefined,
      examSubCategoryTitle:
        ct === 'exam_level' ? (matchedExamSub?.title ?? raw.examSubCategoryTitle) : undefined,
      examLevelId: ct === 'exam_level' && raw.examLevelId ? raw.examLevelId : undefined,
      alphabetPracticeId: ct === 'alphabet' ? raw.alphabetPracticeId : undefined,
      alphabetPracticeTitle:
        ct === 'alphabet'
          ? (matchedAlpha?.scriptName ||
              matchedAlpha?.cardTitle ||
              matchedAlpha?.title ||
              raw.alphabetPracticeTitle)
          : undefined,
      alphabetSubTopicId:
        ct === 'alphabet' && raw.alphabetSubTopicId ? raw.alphabetSubTopicId : undefined,
      alphabetSubTopicTitle:
        ct === 'alphabet' && raw.alphabetSubTopicId
          ? (matchedSubTopic?.title.split('(')[0]?.trim() ||
              matchedSubTopic?.title ||
              raw.alphabetSubTopicTitle)
          : undefined,
      readingPracticeId: ct === 'reading' ? raw.readingPracticeId : undefined,
      readingPracticeTitle:
        ct === 'reading' ? (matchedReading?.title ?? raw.readingPracticeTitle) : undefined,
      theoryId: ct === 'theory' ? raw.theoryId : undefined,
      theoryTitle: ct === 'theory' ? (matchedTheory?.title ?? raw.theoryTitle) : undefined,
      mergedExamId: ct === 'merged_exam' ? raw.mergedExamId : undefined,
      mergedExamTitle: ct === 'merged_exam' ? raw.mergedExamTitle : undefined,
      gameId: ct === 'game' ? raw.gameId : undefined,
      gameTitle: ct === 'game' ? raw.gameTitle : undefined,
      xp: Math.max(5, Number(raw.xp) || 15),
      nodeColor: raw.nodeColor || accentColor,
      offsetPx: Number(raw.offsetPx) || 0,
    };
  };

  const validateDraftLinkage = (raw: Omit<LearningPathNode, 'id'>): string | null => {
    const ct = resolveNodeContentType(raw);
    if (!raw.title.trim()) {
      return 'Please enter a Node Title (or select an item above to auto-fill it).';
    }
    if (ct === 'alphabet' && !raw.alphabetPracticeId) {
      return 'Please select an Alphabet Practice set to attach to this node.';
    }
    if (ct === 'reading' && !raw.readingPracticeId) {
      return 'Please select a Voice Reading Practice paragraph to attach to this node.';
    }
    if (ct === 'theory' && !raw.theoryId) {
      return 'Please select a Theory Lesson to attach to this node.';
    }
    return null;
  };

  const saveNode = () => {
    const err = validateDraftLinkage(draftNode);
    if (err) {
      setSaveError(err);
      return;
    }
    setSaveError(null);
    const normalizedDraft = buildNormalizedNodePayload(draftNode);

    let next: LearningPathNode[];
    if (editingNodeId) {
      next = nodes.map((n) =>
        n.id === editingNodeId
          ? { ...normalizedDraft, id: editingNodeId, skipNode: n.skipNode }
          : n,
      );
    } else {
      const createdNode: LearningPathNode = { ...normalizedDraft, id: `node-${Date.now()}` };
      if (insertAtStep >= 0 && insertAtStep <= nodes.length) {
        next = [...nodes.slice(0, insertAtStep), createdNode, ...nodes.slice(insertAtStep)];
      } else {
        next = [...nodes, createdNode];
      }
    }

    setNodes(next);
    setEditingNodeId(null);
    setInsertAtStep(-1);
    setDraftNode(buildFreshDraftNode(subCategoryId, accentColor, next.length + 1));
  };

  const startEditNode = (node: LearningPathNode) => {
    const ct = resolveNodeContentType(node);
    setSaveError(null);
    setEditingNodeId(node.id);
    setDraftNode({
      levelNumber: node.levelNumber,
      title: node.title,
      contentType: ct,
      nodeType: node.nodeType,
      nodeIcon: resolveNodeIconKey(node.nodeType, node.nodeIcon),
      examSubCategoryId: node.examSubCategoryId || subCategoryId,
      examSubCategoryTitle: node.examSubCategoryTitle ?? '',
      examLevelId: node.examLevelId ?? '',
      alphabetPracticeId: node.alphabetPracticeId ?? '',
      alphabetPracticeTitle: node.alphabetPracticeTitle ?? '',
      alphabetSubTopicId: node.alphabetSubTopicId ?? '',
      alphabetSubTopicTitle: node.alphabetSubTopicTitle ?? '',
      readingPracticeId: node.readingPracticeId ?? '',
      readingPracticeTitle: node.readingPracticeTitle ?? '',
      theoryId: node.theoryId ?? '',
      theoryTitle: node.theoryTitle ?? '',
      mergedExamId: node.mergedExamId ?? '',
      mergedExamTitle: node.mergedExamTitle ?? '',
      gameId: node.gameId ?? '',
      gameTitle: node.gameTitle ?? '',
      xp: node.xp,
      nodeColor: node.nodeColor || accentColor,
      offsetPx: node.offsetPx,
    });
  };

  const openSkipEditor = (node: LearningPathNode) => {
    setSkipEditorNodeId(node.id);
    setSkipPaperId(node.skipNode?.paperId ?? '');
    setSkipTitle(node.skipNode?.title || `Skip ${node.title}`);
    setSaveError(null);
  };

  const saveSkipNode = () => {
    if (!skipEditorNodeId) return;
    const paper = skipPapers.find((item) => item.id === skipPaperId);
    if (!paper) {
      setSaveError('Select a published exam paper for this skip node.');
      return;
    }
    const host = nodes.find((node) => node.id === skipEditorNodeId);
    if (!host) return;
    const skipNode: LearningPathSkipNode = {
      id: host.skipNode?.id || `skip-${host.id}`,
      title: skipTitle.trim() || `Skip ${host.title}`,
      paperId: paper.id,
      paperTitle: paper.title,
      examKind: paper.examKind,
      paperType: paper.paperType,
      passingScore: paper.passingScore || 60,
      durationMinutes: paper.durationMinutes || 30,
      xp: paper.xpReward || 15,
      nodeColor: '#F59E0B',
      nodeIcon: 'target',
      offsetPx: skipNodeOffsetPx(host.offsetPx ?? 0),
    };
    setNodes((current) =>
      current.map((node) => (node.id === skipEditorNodeId ? { ...node, skipNode } : node)),
    );
    setSkipEditorNodeId(null);
    setSavedNotice(`Skip node added beside ${host.title}. Save the learning path to publish it.`);
  };

  const removeSkipNode = (nodeId: string) => {
    setNodes((current) =>
      current.map((node) => (node.id === nodeId ? { ...node, skipNode: undefined } : node)),
    );
    if (skipEditorNodeId === nodeId) setSkipEditorNodeId(null);
  };

  const moveNode = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= nodes.length) return;
    const slotOffsets = nodes.map((node) => node.offsetPx);
    const next = [...nodes];
    const [item] = next.splice(idx, 1);
    if (!item) return;
    next.splice(target, 0, item);
    const moved = next.map((node, slot) => ({
      ...node,
      offsetPx: slotOffsets[slot] ?? 0,
    }));
    setNodes(moved);
    if (editingNodeId) {
      const editing = moved.find((node) => node.id === editingNodeId);
      if (editing) {
        setDraftNode((current) => ({ ...current, offsetPx: editing.offsetPx }));
      }
    }
  };

  const previewNodes = useMemo(() => {
    if (!editingNodeId || !draftNode.title.trim()) return nodes;
    const normalized = buildNormalizedNodePayload(draftNode);
    return nodes.map((n) =>
      n.id === editingNodeId ? { ...normalized, id: editingNodeId, skipNode: n.skipNode } : n,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    alphabetPractices,
    draftNode,
    editingNodeId,
    nodes,
    readingPractices,
    subCategoryId,
    subCategoryOptions,
    theoryOptions,
  ]);

  const saveMutation = useMutation({
    mutationFn: async (asTemplate: boolean) => {
      const saveAsTpl = asTemplate || (Boolean(editId) && isTemplate);
      if (!saveAsTpl && !subCategoryId) {
        throw new Error('Please select a Sub-Category Course before saving this Learning Path.');
      }
      if (!title.trim()) {
        throw new Error('Please enter a Learning Path title.');
      }
      setSaveError(null);

      let nodesToSave = nodes;
      if (editingNodeId && draftNode.title.trim()) {
        const err = validateDraftLinkage(draftNode);
        if (err) throw new Error(err);
        const committed = {
          ...buildNormalizedNodePayload(draftNode),
          id: editingNodeId,
          skipNode: nodes.find((n) => n.id === editingNodeId)?.skipNode,
        };
        nodesToSave = nodes.map((n) => (n.id === editingNodeId ? committed : n));
      } else if (!editingNodeId && draftNode.title.trim() && !validateDraftLinkage(draftNode)) {
        const autoCreated: LearningPathNode = {
          ...buildNormalizedNodePayload(draftNode),
          id: `node-${Date.now()}`,
        };
        if (insertAtStep >= 0 && insertAtStep <= nodes.length) {
          nodesToSave = [
            ...nodes.slice(0, insertAtStep),
            autoCreated,
            ...nodes.slice(insertAtStep),
          ];
        } else {
          nodesToSave = [...nodes, autoCreated];
        }
      }

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: asTemplate && !isTemplate ? undefined : pathId || undefined,
          title: title.trim(),
          description,
          categoryId: categoryId || selectedSub?.categoryId || '',
          categoryTitle: selectedCat?.title || selectedSub?.categoryTitle || '',
          subCategoryId: saveAsTpl ? '' : subCategoryId,
          subCategoryTitle: saveAsTpl ? '' : (selectedSub?.title ?? ''),
          themeColor,
          accentColor,
          nodes: nodesToSave,
          isTemplate: saveAsTpl,
          status,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Failed to save learning path (HTTP ${res.status})`);
      }
      return (await res.json()) as LearningPathRecord;
    },
    onSuccess: async (saved) => {
      if (!saved.isTemplate) {
        setPathId(saved.id);
        setNodes(saved.nodes ?? []);
        setEditingNodeId(null);
        setInsertAtStep(-1);
        setDraftNode(
          buildFreshDraftNode(
            saved.subCategoryId ?? subCategoryId,
            saved.accentColor || accentColor,
            (saved.nodes?.length ?? 0) + 1,
          ),
        );
      }
      setSavedNotice(
        saved.isTemplate
          ? 'Saved as a reusable Path Template!'
          : `Learning Path for "${saved.subCategoryTitle || selectedSub?.title || 'Sub-Category'}" saved and synced to User Learning Guide!`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-learning-paths'] }),
      ]);
      broadcastLearningPathUpdate(saved.subCategoryId);
    },
    onError: (err: Error) => setSaveError(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {pathId ? 'Edit Learning Path' : 'Create Learning Path'}
          </h1>
          <p className="text-sm text-slate-500">
            Design the canonical Duolingo-style learning path for each Sub-Category. Attach Exam
            Levels, Alphabet Practice, Voice Reading Paragraphs, or Theory Lessons to any step.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => saveMutation.mutate(true)}
            disabled={saveMutation.isPending}
            className="rounded-xl text-xs font-bold"
          >
            Save as Template
          </Button>
          <Button
            type="button"
            onClick={() => saveMutation.mutate(false)}
            disabled={saveMutation.isPending}
            className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Learning Path'}
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => void navigate('/admin/all-learning-paths')}
            className="underline"
          >
            View All Paths &rarr;
          </button>
        </div>
      )}

      {saveError && (
        <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      {/* Step 1: Course Binding & Colors */}
      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              1. Bind Course Category, Sub-Category &amp; Path Colors
            </h2>
            {subCategoryId && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  pathId ? 'bg-emerald-50 text-[#2E7D1B]' : 'bg-amber-50 text-amber-700'
                }`}
              >
                {pathId ? 'Synced with Student Learning Guide' : 'New Path for Sub-Category'}
              </span>
            )}
          </div>
          {levelsForPathSub.length > 0 && (
            <button
              type="button"
              onClick={handleAutoImportLevels}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#E4D5FF]"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Auto-Import {levelsForPathSub.length} Exam Level(s)
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <label className="text-xs font-bold text-slate-700">Country</label>
            <select
              value={filterCountryId}
              onChange={(e) => {
                setFilterCountryId(e.target.value);
                setFilterCategoryId('');
                handleSelectSubCategory('');
              }}
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-900"
            >
              <option value="">All Countries</option>
              {countriesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title || c.name || c.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Course Category</label>
            <select
              value={filterCategoryId}
              onChange={(e) => {
                setFilterCategoryId(e.target.value);
                handleSelectSubCategory('');
              }}
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-900"
            >
              <option value="">All Courses</option>
              {(() => {
                const matchedCats = categoriesList.filter(
                  (cat) =>
                    !filterCountryId ||
                    cat.countryId === filterCountryId ||
                    (cat as { country?: string }).country === filterCountryId,
                );
                const list = matchedCats.length > 0 ? matchedCats : categoriesList;
                return list.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title || cat.name || cat.id}
                  </option>
                ));
              })()}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Sub-Category Course</label>
            <select
              value={subCategoryId}
              onChange={(e) => handleSelectSubCategory(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-900"
            >
              <option value="">-- Select Sub-Category --</option>
              {(() => {
                const filteredSubs = subCategoryOptions.filter((sub) => {
                  if (filterCategoryId) return sub.categoryId === filterCategoryId;
                  if (filterCountryId) {
                    const matchedCats = categoriesList.filter(
                      (c) =>
                        c.countryId === filterCountryId ||
                        (c as { country?: string }).country === filterCountryId,
                    );
                    if (matchedCats.length === 0) return true;
                    const allowedCatIds = new Set(matchedCats.map((c) => c.id));
                    return allowedCatIds.has(sub.categoryId);
                  }
                  return true;
                });
                const list = filteredSubs.length > 0 ? filteredSubs : subCategoryOptions;
                return list.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.title} ({sub.categoryTitle})
                  </option>
                ));
              })()}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Learning Path Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Japanese Language N5 Gamified Path"
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="text-xs font-bold text-slate-700">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short motivation or overview for this path..."
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Primary Banner Color</label>
            <div className="mt-2 flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#000000]" />
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setThemeColor(hex)}
                  className={`h-6 w-6 rounded-full transition ${
                    themeColor === hex ? 'scale-110 ring-2 ring-slate-900' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="h-7 w-8 cursor-pointer rounded"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Default Node Color</label>
            <div className="mt-2 flex items-center gap-2">
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setAccentColor(hex);
                    setDraftNode((prev) => ({ ...prev, nodeColor: hex }));
                  }}
                  className={`h-6 w-6 rounded-full transition ${
                    accentColor === hex ? 'scale-110 ring-2 ring-slate-900' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={accentColor}
                onChange={(e) => {
                  setAccentColor(e.target.value);
                  setDraftNode((prev) => ({ ...prev, nodeColor: e.target.value }));
                }}
                className="h-7 w-8 cursor-pointer rounded"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Node Designer & Live Path Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              {editingNodeId ? '2. Edit Path Node' : '2. Add Path Node'}
            </h2>
            {editingNodeId && (
              <button
                type="button"
                onClick={() => {
                  setEditingNodeId(null);
                  setSaveError(null);
                  setDraftNode(buildFreshDraftNode(subCategoryId, accentColor, nodes.length + 1));
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-200"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Edit
              </button>
            )}
          </div>

          {/* PRIMARY SELECTOR: What Content Is Attached to This Path Node? */}
          <div className="space-y-2 rounded-2xl border border-slate-200/85 bg-slate-50/75 p-3.5">
            <label
              htmlFor="node-content-type-select"
              className="block text-[11px] font-extrabold uppercase tracking-wider text-[#11183C]"
            >
              Node Content / Activity Type *
            </label>

            <select
              id="node-content-type-select"
              value={activeContentType}
              onChange={(e) =>
                handleSwitchContentType(e.target.value as LearningPathContentType)
              }
              className="h-10 w-full rounded-xl bg-white px-3 text-xs font-extrabold text-[#11183C] ring-1 ring-slate-200"
            >
              {NODE_CONTENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5 sm:grid-cols-4">
              {NODE_CONTENT_TYPE_OPTIONS.map((opt) => {
                const isSelected = activeContentType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSwitchContentType(opt.value)}
                    className={`rounded-xl px-2 py-1.5 text-[11px] font-extrabold transition ${
                      isSelected
                        ? 'bg-[#000000] text-[#ADFF2F] shadow-xs'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200/80 hover:bg-[#F6FDE8]'
                    }`}
                  >
                    {opt.value === 'exam_level'
                      ? 'Exam Level'
                      : opt.value === 'alphabet'
                        ? 'Alphabet'
                        : opt.value === 'reading'
                          ? 'Reading'
                          : opt.value === 'merged_exam'
                            ? 'Merged Exam'
                            : opt.value === 'game'
                              ? 'Game'
                              : 'Theory'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* DYNAMIC PICKER 1: EXAM & EXAM LEVEL */}
          {activeContentType === 'exam_level' && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F6FDE8]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <GraduationCap className="h-4 w-4 text-[#000000]" />
                  Select Exam &amp; Exam Level *
                </span>
                <Link
                  to="/admin/exam-management"
                  className="text-[11px] font-extrabold text-[#0B5FFF] underline"
                >
                  + Manage Exam Levels
                </Link>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-700">
                  1. Exam Course / Sub-Category
                </label>
                <select
                  value={activeExamSubId}
                  onChange={(e) => {
                    const nextExamSub = e.target.value;
                    const subObj = subCategoryOptions.find((s) => s.id === nextExamSub);
                    const lvls = examLevels
                      .filter((l) => l.subCategoryId === nextExamSub)
                      .sort((a, b) => a.levelNumber - b.levelNumber);
                    const firstLvl = lvls[0] ?? null;
                    setDraftNode((prev) => ({
                      ...prev,
                      examSubCategoryId: nextExamSub,
                      examSubCategoryTitle: subObj?.title ?? '',
                      examLevelId: firstLvl?.id ?? '',
                      levelNumber: firstLvl?.levelNumber ?? 1,
                      title: firstLvl ? firstLvl.levelTitle : prev.title,
                      xp: firstLvl?.xpReward ?? prev.xp,
                    }));
                  }}
                  className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
                >
                  <option value="">-- Select Exam Course --</option>
                  {subCategoryOptions.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.title} ({sub.categoryTitle})
                    </option>
                  ))}
                </select>
              </div>

              {levelsForSelectedNodeExam.length > 0 ? (
                <div className="grid gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-9">
                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                      2. Select Exam Level
                    </label>
                    <select
                      value={
                        draftNode.examLevelId ||
                        levelsForSelectedNodeExam.find(
                          (l) => l.levelNumber === draftNode.levelNumber,
                        )?.id ||
                        ''
                      }
                      onChange={(e) => {
                        const lvlId = e.target.value;
                        const chosen = levelsForSelectedNodeExam.find((l) => l.id === lvlId);
                        if (!chosen) return;
                        setDraftNode((prev) => ({
                          ...prev,
                          examLevelId: chosen.id,
                          levelNumber: chosen.levelNumber,
                          title: chosen.levelTitle,
                          xp: chosen.xpReward ?? prev.xp,
                        }));
                      }}
                      className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
                    >
                      <option value="">-- Choose Created Exam Level --</option>
                      {levelsForSelectedNodeExam.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          Level {lvl.levelNumber}: {lvl.levelTitle} (+{lvl.xpReward ?? 15} XP
                          {Array.isArray(lvl.questions) ? ` · ${lvl.questions.length} Qs` : ''})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                      Level #
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={draftNode.levelNumber}
                      onChange={(e) => {
                        const num = Math.max(1, Number(e.target.value) || 1);
                        const matched = levelsForSelectedNodeExam.find(
                          (l) => l.levelNumber === num,
                        );
                        setDraftNode((prev) => ({
                          ...prev,
                          levelNumber: num,
                          examLevelId: matched?.id ?? '',
                          title: matched && !prev.title.trim() ? matched.levelTitle : prev.title,
                        }));
                      }}
                      className="h-9 w-full rounded-xl bg-white px-2.5 text-center text-xs font-extrabold ring-1 ring-slate-200"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                      2. Exam Level Number
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={draftNode.levelNumber}
                      onChange={(e) =>
                        setDraftNode({
                          ...draftNode,
                          levelNumber: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="h-9 w-full rounded-xl bg-white px-3 text-xs font-extrabold ring-1 ring-slate-200"
                    />
                  </div>
                  <div className="flex items-end">
                    <p className="text-[11px] leading-snug text-slate-500">
                      No saved levels for this exam yet — pick a Level # or create levels in{' '}
                      <Link to="/admin/exam-management" className="font-bold text-[#0B5FFF] underline">
                        Exam Management
                      </Link>
                      .
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* DYNAMIC PICKER 2: ALPHABET PRACTICE & SUB-TOPIC */}
          {activeContentType === 'alphabet' && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F6FDE8]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <Languages className="h-4 w-4 text-[#58CC02]" />
                  Select Alphabet &amp; Character Set *
                </span>
                <Link
                  to="/admin/foundation/alphabet-practice"
                  className="text-[11px] font-extrabold text-[#0B5FFF] underline"
                >
                  + Manage Alphabets
                </Link>
              </div>

              {alphabetPractices.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No Alphabet Practice sets created yet.{' '}
                  <Link
                    to="/admin/foundation/alphabet-practice"
                    className="font-extrabold text-[#0B5FFF] underline"
                  >
                    Create an Alphabet first &rarr;
                  </Link>
                </p>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-700">
                      1. Select Alphabet
                    </label>
                    <select
                      value={draftNode.alphabetPracticeId ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const chosen = alphabetPractices.find((a) => a.id === nextId);
                        const label = chosen ? chosen.cardTitle || chosen.title : '';
                        setDraftNode((prev) => ({
                          ...prev,
                          alphabetPracticeId: nextId,
                          alphabetPracticeTitle: chosen?.scriptName || label,
                          alphabetSubTopicId: '',
                          alphabetSubTopicTitle: '',
                          title: label || prev.title,
                          xp: chosen?.xpReward ?? prev.xp,
                          nodeColor: chosen?.accentColor || prev.nodeColor,
                          nodeIcon: alphabetNodeIconKey(chosen?.scriptName, label),
                        }));
                      }}
                      className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
                    >
                      <option value="">-- Choose Alphabet Practice Set --</option>
                      {alphabetPractices.map((ap) => (
                        <option key={ap.id} value={ap.id}>
                          {ap.cardTitle || ap.title} ({ap.characters?.length ?? 0} Letters · +
                          {ap.xpReward ?? 15} XP)
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedAlphabetObj && (selectedAlphabetObj.subTopics?.length ?? 0) > 0 && (
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-slate-700">
                        2. Select Sub-Topic / Character Set (Optional)
                      </label>
                      <select
                        value={draftNode.alphabetSubTopicId ?? ''}
                        onChange={(e) => {
                          const topicId = e.target.value;
                          const topicObj = (selectedAlphabetObj.subTopics ?? []).find(
                            (st) => st.id === topicId,
                          );
                          const shortTopic = topicObj?.title.split('(')[0]?.trim() || topicObj?.title || '';
                          const baseName =
                            selectedAlphabetObj.scriptName ||
                            selectedAlphabetObj.cardTitle ||
                            selectedAlphabetObj.title;
                          setDraftNode((prev) => ({
                            ...prev,
                            alphabetSubTopicId: topicId,
                            alphabetSubTopicTitle: shortTopic,
                            title: topicObj
                              ? `${baseName} — ${shortTopic}`
                              : selectedAlphabetObj.cardTitle || selectedAlphabetObj.title,
                          }));
                        }}
                        className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
                      >
                        <option value="">
                          Entire {selectedAlphabetObj.scriptName || 'Alphabet'} (All{' '}
                          {selectedAlphabetObj.characters?.length ?? 0} Letters)
                        </option>
                        {(selectedAlphabetObj.subTopics ?? []).map((st, idx) => {
                          const count = (selectedAlphabetObj.characters ?? []).filter(
                            (c) => c.subTopicId === st.id,
                          ).length;
                          return (
                            <option key={st.id} value={st.id}>
                              {idx + 1}. {st.title} ({count} Letters)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* DYNAMIC PICKER 3: VOICE READING PRACTICE PARAGRAPH */}
          {activeContentType === 'reading' && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F6FDE8]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <Mic className="h-4 w-4 text-[#0B5FFF]" />
                  Select Voice Reading Paragraph *
                </span>
                <Link
                  to="/admin/foundation/reading-practice"
                  className="text-[11px] font-extrabold text-[#0B5FFF] underline"
                >
                  + Manage Paragraphs
                </Link>
              </div>

              {readingPractices.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No Reading Practice paragraphs created yet.{' '}
                  <Link
                    to="/admin/foundation/reading-practice"
                    className="font-extrabold text-[#0B5FFF] underline"
                  >
                    Create a paragraph first &rarr;
                  </Link>
                </p>
              ) : (
                <>
                  <select
                    value={draftNode.readingPracticeId ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const chosen = readingPractices.find((r) => r.id === nextId);
                      setDraftNode((prev) => ({
                        ...prev,
                        readingPracticeId: nextId,
                        readingPracticeTitle: chosen?.title ?? '',
                        title: chosen ? chosen.title : prev.title,
                        xp: chosen?.xpReward ?? prev.xp,
                        nodeColor: chosen?.accentColor || prev.nodeColor,
                      }));
                    }}
                    className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
                  >
                    <option value="">-- Choose Reading Practice Paragraph --</option>
                    {readingPractices.map((rp) => (
                      <option key={rp.id} value={rp.id}>
                        {rp.title} ({rp.levelLabel} · +{rp.xpReward} XP)
                      </option>
                    ))}
                  </select>

                  {selectedReadingObj && (
                    <p className="line-clamp-2 rounded-xl bg-white px-3 py-2 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70">
                      {selectedReadingObj.passageText}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* DYNAMIC PICKER 6: INTERACTIVE GAME */}
          {activeContentType === 'game' && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F6FDE8]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <Sparkles className="h-4 w-4 text-[#000000]" />
                  Search &amp; Select Interactive Game *
                </span>
                <Link
                  to="/admin/all-games"
                  className="text-[11px] font-extrabold text-[#0B5FFF] underline"
                >
                  Open All Games
                </Link>
              </div>
              <input
                type="search"
                value={gameSearch}
                onChange={(e) => setGameSearch(e.target.value)}
                placeholder="Search games (e.g. Hiragana, Katakana)..."
                className="h-9 w-full rounded-xl bg-white px-3 text-xs font-semibold text-[#11183C] ring-1 ring-slate-200"
              />
              <select
                value={draftNode.gameId ?? ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const chosen = AVAILABLE_GAMES.find((g) => g.id === nextId);
                  setDraftNode((prev) => ({
                    ...prev,
                    gameId: nextId,
                    gameTitle: chosen?.title ?? '',
                    title: chosen?.title ?? prev.title,
                  }));
                }}
                className="h-10 w-full rounded-xl bg-white px-3 text-xs font-extrabold text-[#11183C] ring-1 ring-slate-200"
              >
                <option value="">-- Select Game --</option>
                {AVAILABLE_GAMES.filter(
                  (g) =>
                    !gameSearch.trim() ||
                    g.title.toLowerCase().includes(gameSearch.trim().toLowerCase()) ||
                    g.category.toLowerCase().includes(gameSearch.trim().toLowerCase()),
                ).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({g.category})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* DYNAMIC PICKER 5: MERGED EXAM */}
          {activeContentType === 'merged_exam' && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F6FDE8]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <GraduationCap className="h-4 w-4 text-[#000000]" />
                  Select Merged Exam *
                </span>
                <Link
                  to="/admin/public-exam-management"
                  className="text-[11px] font-extrabold text-[#0B5FFF] underline"
                >
                  + Manage Merged Exams
                </Link>
              </div>

              {mergedExamOptions.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No merged exams found yet.{' '}
                  <Link
                    to="/admin/public-exam-management"
                    className="font-extrabold text-[#0B5FFF] underline"
                  >
                    Create a Merged Exam in Exam Merge Order &rarr;
                  </Link>
                </p>
              ) : (
                <select
                  value={draftNode.mergedExamId ?? ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const chosen = mergedExamOptions.find((m) => m.id === nextId);
                    setDraftNode((prev) => ({
                      ...prev,
                      mergedExamId: nextId,
                      mergedExamTitle: chosen?.title ?? '',
                      title: chosen?.title ?? prev.title,
                    }));
                  }}
                  className="h-10 w-full rounded-xl bg-white px-3 text-xs font-extrabold text-[#11183C] ring-1 ring-slate-200"
                >
                  <option value="">-- Select Merged Exam --</option>
                  {mergedExamOptions.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.paperIds.length} papers · {m.totalQuestions} Qs)
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* DYNAMIC PICKER 4: THEORY LESSON */}
          {activeContentType === 'theory' && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F6FDE8]/65 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                  <BookOpen className="h-4 w-4 text-[#000000]" />
                  Select Theory Lesson *
                </span>
                <Link
                  to="/admin/all-theory"
                  className="text-[11px] font-extrabold text-[#0B5FFF] underline"
                >
                  + Manage Theory
                </Link>
              </div>

              {theoryOptions.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No Theory documents found yet.{' '}
                  <Link
                    to="/admin/theory/create"
                    className="font-extrabold text-[#0B5FFF] underline"
                  >
                    Create a Theory Lesson &rarr;
                  </Link>
                </p>
              ) : (
                <select
                  value={draftNode.theoryId ?? ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const chosen = theoryOptions.find((t) => t.id === nextId);
                    setDraftNode((prev) => ({
                      ...prev,
                      theoryId: nextId,
                      theoryTitle: chosen?.title ?? '',
                      title: chosen ? chosen.title : prev.title,
                    }));
                  }}
                  className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C] ring-1 ring-slate-200"
                >
                  <option value="">-- Choose Theory Lesson --</option>
                  {theoryOptions.map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.title} ({th.category})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Node Title, Path Step, XP, Curve, Icon & Color (hidden for Game nodes — uses Game's own icon & title) */}
          {activeContentType !== 'game' && (
            <>
              {/* Node Title & Path Step Placement */}
              <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Node Display Title *</label>
              <input
                value={draftNode.title}
                onChange={(e) => setDraftNode({ ...draftNode, title: e.target.value })}
                placeholder="e.g. Hiragana Gojuon / Level 1 Particles"
                className="mt-1 h-9 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
              />
            </div>

            {!editingNodeId ? (
              <div>
                <label className="text-xs font-bold text-slate-700">Place at Path Step</label>
                <select
                  value={insertAtStep}
                  onChange={(e) => setInsertAtStep(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-xl bg-slate-50 px-2 text-xs font-semibold"
                >
                  <option value={-1}>Step {nodes.length + 1} (End of Path)</option>
                  {nodes.map((n, i) => (
                    <option key={n.id} value={i}>
                      Insert at Step {i + 1} (before &ldquo;{n.title}&rdquo;)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="text-xs font-bold text-slate-700">Visual Badge Style</label>
                <select
                  value={draftNode.nodeType}
                  onChange={(e) => {
                    const nextType = e.target.value as LearningPathNodeType;
                    setDraftNode((prev) => ({
                      ...prev,
                      nodeType: nextType,
                    }));
                  }}
                  className="mt-1 h-9 w-full rounded-xl bg-slate-50 px-2 text-xs font-semibold"
                >
                  {NODE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">XP Reward</label>
              <input
                type="number"
                min={5}
                value={draftNode.xp}
                onChange={(e) =>
                  setDraftNode({ ...draftNode, xp: Math.max(5, Number(e.target.value) || 15) })
                }
                className="mt-1 h-9 w-full rounded-xl bg-slate-50 px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Curve Position</label>
              <select
                value={draftNode.offsetPx}
                onChange={(e) => setDraftNode({ ...draftNode, offsetPx: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl bg-slate-50 px-2 text-xs font-semibold"
              >
                {OFFSET_PRESETS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Node Icon</label>
            <NodeIconPicker
              value={resolveNodeIconKey(draftNode.nodeType, draftNode.nodeIcon)}
              onChange={(key) => setDraftNode({ ...draftNode, nodeIcon: key })}
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Node Color</label>
            <div className="mt-1.5 flex items-center gap-2">
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setDraftNode({ ...draftNode, nodeColor: hex })}
                  className={`h-6 w-6 rounded-full transition ${
                    draftNode.nodeColor === hex ? 'scale-110 ring-2 ring-slate-900' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={draftNode.nodeColor}
                onChange={(e) => setDraftNode({ ...draftNode, nodeColor: e.target.value })}
                className="h-7 w-8 cursor-pointer rounded"
              />
            </div>
          </div>
            </>
          )}

          <Button
            type="button"
            onClick={saveNode}
            className="h-9 w-full rounded-xl bg-[#0B5FFF] text-xs font-bold text-white hover:bg-[#094AD0]"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {editingNodeId ? 'Update Path Node' : 'Add Node to Path'}
          </Button>
        </div>

        {/* Live Colored Gamified Path Preview (Identical Node Renderer to Student Learning Guide) */}
        <div className="space-y-6 rounded-3xl bg-gradient-to-b from-[#F6FDE8] to-white p-6 lg:sticky lg:top-6 lg:col-span-7 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <div
            className="flex items-center justify-between rounded-2xl p-5 text-white shadow-md shadow-black/5"
            style={{ backgroundColor: themeColor }}
          >
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/85">
                <Sparkles className="h-3.5 w-3.5" />
                {selectedSub?.title || 'Select a Sub-Category'}
              </p>
              <h3 className="mt-1 text-xl font-extrabold">{title || 'Learning Path Preview'}</h3>
            </div>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold">
              {previewNodes.length} Nodes
            </span>
          </div>

          {previewNodes.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center text-xs text-slate-500">
              Select a Node Content Type on the left (Exam Level, Alphabet Practice, Voice Reading,
              or Theory Lesson) to add steps to {selectedSub?.title || 'this Sub-Category'}.
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-6 py-2">
              {previewNodes.map((node, idx) => {
                const isBeingEdited = editingNodeId === node.id;
                const ct = resolveNodeContentType(node);
                return (
                  <div
                    key={node.id}
                    className="flex flex-col items-center gap-1.5"
                    style={{ transform: `translateX(${node.offsetPx ?? 0}px)` }}
                  >
                    <div className="group relative flex items-center gap-2">
                      {/* Hover / Touch Chat-Cloud Summary */}
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 hidden w-60 -translate-x-1/2 rounded-2xl border border-slate-200 bg-slate-950 p-3 text-left text-[11px] text-white shadow-xl group-hover:block">
                        <p className="font-black text-[#ADFF2F]">
                          Step {idx + 1}: {node.title}
                        </p>
                        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                          {ct.replace('_', ' ')} · +{node.xp} XP
                        </p>
                        <p className="mt-1 border-t border-white/10 pt-1 text-[10px] text-slate-200">
                          {formatNodeLinkSummary(node)}
                        </p>
                      </div>
                      {ct === 'game' ? (
                        <GamePathNodeIcon
                          gameId={node.gameId}
                          className={`h-16 w-16 transition ${
                            isBeingEdited ? 'ring-4 ring-[#ADFF2F]' : ''
                          }`}
                        />
                      ) : (
                        <div
                          className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-md transition ${
                            isBeingEdited ? 'ring-4 ring-[#ADFF2F]' : ''
                          }`}
                          style={{ backgroundColor: node.nodeColor || accentColor || '#58CC02' }}
                        >
                          <LearningPathNodeIcon
                            nodeType={node.nodeType}
                            nodeIcon={node.nodeIcon}
                            className="h-6 w-6 text-white"
                          />
                        </div>
                      )}
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => setCheckingLessonNode(node)}
                          className="rounded bg-[#F6FDE8] px-1.5 py-0.5 text-[10px] font-extrabold text-black ring-1 ring-[#58CC02]/40 hover:bg-[#ADFF2F]"
                          title="Check the lesson"
                        >
                          Check the lesson
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const original = nodes.find((n) => n.id === node.id) ?? node;
                            startEditNode(original);
                          }}
                          className="rounded p-1 text-[#000000] hover:bg-[#F6FDE8]"
                          aria-label="Edit node"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveNode(idx, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100"
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveNode(idx, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100"
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingNodeId === node.id) {
                              setEditingNodeId(null);
                              setDraftNode(
                                buildFreshDraftNode(
                                  subCategoryId,
                                  accentColor,
                                  Math.max(1, nodes.length),
                                ),
                              );
                            }
                            setNodes(nodes.filter((n) => n.id !== node.id));
                          }}
                          className="rounded p-1 text-[#EA596F] hover:bg-rose-50"
                          aria-label="Delete node"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-[#11183C]">
                      {ct === 'exam_level'
                        ? `Step ${idx + 1} (L${node.levelNumber}): ${node.title}`
                        : `Step ${idx + 1}: ${node.title}`}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      {formatNodeLinkSummary(node)} · +{node.xp} XP
                    </span>
                    {node.skipNode?.paperId ? (
                      <div
                        className="mt-2 flex flex-col items-center gap-1"
                        style={{
                          transform: `translateX(${(node.skipNode.offsetPx ?? skipNodeOffsetPx(node.offsetPx ?? 0)) - (node.offsetPx ?? 0)}px)`,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-md"
                            style={{ backgroundColor: node.skipNode.nodeColor || '#F59E0B' }}
                          >
                            <LearningPathNodeIcon
                              nodeType="checkpoint"
                              nodeIcon={node.skipNode.nodeIcon || 'target'}
                              className="h-5 w-5 text-white"
                            />
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => openSkipEditor(node)}
                              className="rounded p-1 text-[#000000] hover:bg-[#F6FDE8]"
                              aria-label="Edit skip node"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSkipNode(node.id)}
                              className="rounded p-1 text-[#EA596F] hover:bg-rose-50"
                              aria-label="Delete skip node"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <span className="text-[11px] font-extrabold text-[#11183C]">
                          Skip: {node.skipNode.title}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          {node.skipNode.paperTitle} · Pass {node.skipNode.passingScore}%
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSkipEditor(node)}
                        className="mt-1 rounded-full bg-white px-3 py-1 text-[10px] font-extrabold text-[#0B5FFF] shadow-sm ring-1 ring-slate-200"
                      >
                        Add skip node
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {skipEditorNodeId && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Skip node</h2>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Attach an exam paper. If the student reaches the pass mark, this step is skipped.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSkipEditorNodeId(null)}
                className="rounded-xl bg-slate-100 p-2 text-slate-600"
                aria-label="Close skip node"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="mt-4 block">
              <span className="text-xs font-bold text-slate-700">Skip node title</span>
              <input
                value={skipTitle}
                onChange={(event) => setSkipTitle(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              />
            </label>
            <label className="mt-3 block">
              <span className="text-xs font-bold text-slate-700">Exam paper</span>
              <select
                value={skipPaperId}
                onChange={(event) => setSkipPaperId(event.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-semibold"
              >
                <option value="">-- Select exam paper --</option>
                {skipPapers.map((paper) => (
                  <option key={paper.id} value={paper.id}>
                    {paper.title} · Pass {paper.passingScore}%
                  </option>
                ))}
              </select>
            </label>
            {skipPapers.length === 0 && (
              <p className="mt-2 text-[11px] font-semibold text-slate-500">
                No published exam papers for this course yet. Create one in Public Exam Management.
              </p>
            )}
            {skipPaperId && (
              <p className="mt-2 text-[11px] font-bold text-slate-600">
                Pass mark:{' '}
                {skipPapers.find((paper) => paper.id === skipPaperId)?.passingScore ?? 60}%
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSkipEditorNodeId(null)}
                className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveSkipNode}
                className="rounded-xl bg-[#0B5FFF] px-3 py-2 text-xs font-bold text-white"
              >
                Save skip node
              </button>
            </div>
          </div>
        </div>
      )}
      {checkingLessonNode && (
        <div
          className="fixed inset-0 z-50 flex justify-start bg-black/40 backdrop-blur-xs"
          onClick={() => setCheckingLessonNode(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="inline-block rounded-full bg-[#ADFF2F] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-black">
                  Lesson Preview
                </span>
                <h3 className="mt-1 text-base font-black text-slate-900">
                  {checkingLessonNode.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCheckingLessonNode(null)}
                className="rounded-full bg-slate-100 px-3 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
              >
                ✕ Close
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto text-xs">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-extrabold text-slate-800">
                  Activity Type:{' '}
                  <span className="uppercase text-emerald-700">
                    {resolveNodeContentType(checkingLessonNode).replace('_', ' ')}
                  </span>
                </p>
                <p className="mt-1 font-semibold text-slate-600">
                  XP Reward: +{checkingLessonNode.xp} XP
                </p>
                <p className="mt-1 font-semibold text-slate-600">
                  Linked Content: {formatNodeLinkSummary(checkingLessonNode)}
                </p>
              </div>

              {checkingLessonNode.examSubCategoryId && (
                <iframe
                  title="Lesson Preview"
                  src={`/guest/exam/${encodeURIComponent(checkingLessonNode.examSubCategoryId)}?level=${checkingLessonNode.levelNumber}`}
                  className="h-[520px] w-full rounded-2xl border border-slate-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
