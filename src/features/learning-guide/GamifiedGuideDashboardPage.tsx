import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Check,
  Compass,
  Crown,
  Flag,
  Flame,
  Gem,
  GripHorizontal,
  Heart,
  Link2,
  Lock,
  Route,
  ShoppingBag,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { buildDailyQuests, useEconomyWallet } from '@/features/economy/economyShared';
import type { AlphabetPracticeRecord } from '@/features/admin-courses/AdminAlphabetPracticePage';
import { readLocalCompletedCharIds } from '@/features/courses/alphabetLessonShared';
import {
  readLocalCompletedReading,
  type ReadingPracticeRecord,
  type ReadingProgressRecord,
} from '@/features/courses/readingPracticeShared';
import { useAuthStore } from '@/stores/auth.store';
import {
  AdventureMapEnvironment,
  WORLD_THEME_CONFIG,
  type AdventureWorldTheme,
} from './AdventureMapEnvironment';
import './adventureMapTheme.css';
import {
  GamePathNodeIcon,
  LearningPathNodeIcon,
  pathStepCompletionLabel,
  readLocalCompletedPathNodes,
  readPassedSkipNodeIds,
  resolveNodeContentType,
  subscribeLearningPathUpdates,
  type LearningPathNode,
  type LearningPathOrganizerRecord,
  type LearningPathRecord,
  type LearningPathSkipProgress,
  type PublishedSubCategoryOption,
} from './learningPathShared';
import { SkipExamOfferDialog } from './SkipExamOfferDialog';

interface UserAlphabetProgressItem {
  practiceId: string;
  completedCharacterIds: string[];
  xpEarned: number;
}

interface StartedCourseSummary {
  subCategoryId: string;
  subCategoryTitle: string;
  completedLevelNumbers: number[];
  xpEarned: number;
}

interface GuideViewTab {
  key: string;
  kind: 'organizer' | 'subCategory';
  title: string;
  organizerId?: string;
  categoryId?: string;
  subCategoryId?: string;
  isStarted: boolean;
  hasPath: boolean;
  themeColor?: string;
}

interface ConnectedStageEntry {
  subCategoryId: string;
  subCategoryTitle: string;
  path: LearningPathRecord | null;
  nodes: LearningPathNode[];
  themeColor: string;
  accentColor: string;
}

interface CursorSparkle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
}

const SPARKLE_COLORS = ['#F472B6', '#FACC15', '#38BDF8', '#A78BFA', '#34D399'];

// Smooth S-curve coordinates in a 600px virtual SVG width
const MAP_WIDTH = 600;
const STEP_VERTICAL_SPACING = 152;
const TOP_PAD = 118;

function getNodeCurveX(idx: number, offsetPx?: number): number {
  const wave = Math.sin(idx * 1.18) * 145;
  const adminBias = typeof offsetPx === 'number' ? Math.max(-70, Math.min(70, offsetPx * 0.5)) : 0;
  return Math.max(105, Math.min(MAP_WIDTH - 105, MAP_WIDTH / 2 + wave + adminBias));
}

function getSkipNodeCoords(mainX: number, mainY: number) {
  const goRight = mainX <= MAP_WIDTH / 2;
  const sx = goRight ? Math.min(MAP_WIDTH - 84, mainX + 148) : Math.max(84, mainX - 148);
  return { x: sx, y: mainY + 64 };
}

function buildCurvedPath(x1: number, y1: number, x2: number, y2: number): string {
  const midY = (y1 + y2) / 2;
  return `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
}

export function GamifiedGuideDashboardPage() {
  const { userId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const authUser = useAuthStore((s) => s.user);
  const isAdmin = authUser?.role === 'ADMIN';
  const uid = authUser?.id ?? userId ?? 'userID';
  const displayName = authUser?.displayName ?? 'Learner';
  const avatarInitials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'KM';
  const { wallet } = useEconomyWallet(uid);
  const dailyQuests = useMemo(() => buildDailyQuests(wallet.streak), [wallet.streak]);

  const requestedSubCategoryId = searchParams.get('subCategoryId') ?? '';
  const requestedCategoryId = searchParams.get('categoryId') ?? '';

  const [publishedPaths, setPublishedPaths] = useState<LearningPathRecord[]>([]);
  const [publishedOrganizers, setPublishedOrganizers] = useState<LearningPathOrganizerRecord[]>([]);
  const [subCategories, setSubCategories] = useState<PublishedSubCategoryOption[]>([]);
  const [startedCourses, setStartedCourses] = useState<StartedCourseSummary[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgressRecord[]>([]);
  const [publishedReadings, setPublishedReadings] = useState<ReadingPracticeRecord[]>([]);
  const [publishedAlphabets, setPublishedAlphabets] = useState<AlphabetPracticeRecord[]>([]);
  const [alphabetProgress, setAlphabetProgress] = useState<UserAlphabetProgressItem[]>([]);
  const [skipProgress, setSkipProgress] = useState<LearningPathSkipProgress[]>([]);
  const [skipOffer, setSkipOffer] = useState<{
    node: LearningPathNode;
    subCategoryId: string;
    continueLesson: () => void;
  } | null>(null);
  const [selectedTabKey, setSelectedTabKey] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [courseSubscriptionIds, setCourseSubscriptionIds] = useState<string[]>([]);

  // Interactive Adventure World State: theme, mouse sparkles, drag-to-pan, draggable player avatar
  const [worldTheme, setWorldTheme] = useState<AdventureWorldTheme>('sakura');
  const [sparkles, setSparkles] = useState<CursorSparkle[]>([]);
  const [draggingAvatar, setDraggingAvatar] = useState(false);
  const [avatarDragPos, setAvatarDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredDropKey, setHoveredDropKey] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [dropNotice, setDropNotice] = useState<string | null>(null);

  const mapViewportRef = useRef<HTMLDivElement | null>(null);
  const lastSparkleRef = useRef<number>(0);
  const sparkleIdRef = useRef<number>(0);
  const panStartRef = useRef<{ y: number; scrollTop: number; scrollEl: HTMLElement | null } | null>(
    null,
  );
  const dropHandlersRef = useRef<Map<string, () => void>>(new Map());

  useEffect(() => {
    if (!uid || uid === 'userID') return;
    let cancelled = false;
    void fetch(
      `${env.VITE_API_BASE_URL}/catalog/course-subscriptions?userId=${encodeURIComponent(uid)}`,
      { cache: 'no-store' },
    )
      .then(async (res) => {
        if (!res.ok) return [];
        const body = (await res.json()) as { items?: Array<{ subCategoryId?: string }> };
        return (body.items ?? []).map((item) => String(item.subCategoryId ?? '')).filter(Boolean);
      })
      .then((ids) => {
        if (!cancelled) setCourseSubscriptionIds(ids);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const loadGuideData = useCallback(async () => {
    let courses: StartedCourseSummary[] = [];
    let paths: LearningPathRecord[] = [];
    let organizers: LearningPathOrganizerRecord[] = [];
    let subs: PublishedSubCategoryOption[] = [];
    let rProg: ReadingProgressRecord[] = [];
    let rSessions: ReadingPracticeRecord[] = [];
    let alphas: AlphabetPracticeRecord[] = [];
    let aProg: UserAlphabetProgressItem[] = [];
    let skips: LearningPathSkipProgress[] = [];

    const [
      coursesResult,
      pathsResult,
      organizersResult,
      subsResult,
      readingProgressResult,
      readingSessionsResult,
      alphabetsResult,
      alphabetProgressResult,
      skipProgressResult,
    ] = await Promise.allSettled([
      fetch(`${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(uid)}`, {
        cache: 'no-store',
      }),
      fetch(`${env.VITE_API_BASE_URL}/catalog/learning-paths`, {
        cache: 'no-store',
      }),
      fetch(`${env.VITE_API_BASE_URL}/catalog/learning-path-organizers`, {
        cache: 'no-store',
      }),
      fetch(`${env.VITE_API_BASE_URL}/catalog/sub-categories`, {
        cache: 'no-store',
      }),
      fetch(
        `${env.VITE_API_BASE_URL}/catalog/foundation/reading-progress?userId=${encodeURIComponent(uid)}`,
        { cache: 'no-store' },
      ),
      fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/reading-practice`, {
        cache: 'no-store',
      }),
      fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-practice`, {
        cache: 'no-store',
      }),
      fetch(
        `${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(uid)}`,
        { cache: 'no-store' },
      ),
      fetch(
        `${env.VITE_API_BASE_URL}/catalog/learning-path-skips?userId=${encodeURIComponent(uid)}`,
        { cache: 'no-store' },
      ),
    ]);

    if (coursesResult.status === 'fulfilled' && coursesResult.value.ok) {
      try {
        courses = (await coursesResult.value.json()) as StartedCourseSummary[];
      } catch {
        courses = [];
      }
    }

    if (courses.length === 0) {
      try {
        const raw = localStorage.getItem(`knowmili_started_courses_${uid}`);
        if (raw) courses = JSON.parse(raw) as StartedCourseSummary[];
      } catch {
        // ignore storage errors
      }
    }

    courses = courses.map((course) => {
      try {
        const localRaw =
          localStorage.getItem(`knowmili_completed_levels_${uid}_${course.subCategoryId}`) ??
          localStorage.getItem(`knowmili_completed_levels_${course.subCategoryId}`);
        if (!localRaw) return course;
        const localDone = JSON.parse(localRaw) as number[];
        const merged = Array.from(new Set([...(course.completedLevelNumbers ?? []), ...localDone]));
        return { ...course, completedLevelNumbers: merged };
      } catch {
        return course;
      }
    });

    if (pathsResult.status === 'fulfilled' && pathsResult.value.ok) {
      try {
        paths = (await pathsResult.value.json()) as LearningPathRecord[];
      } catch {
        paths = [];
      }
    }

    if (organizersResult.status === 'fulfilled' && organizersResult.value.ok) {
      try {
        organizers = (await organizersResult.value.json()) as LearningPathOrganizerRecord[];
      } catch {
        organizers = [];
      }
    }

    if (subsResult.status === 'fulfilled' && subsResult.value.ok) {
      try {
        subs = (await subsResult.value.json()) as PublishedSubCategoryOption[];
      } catch {
        subs = [];
      }
    }

    if (readingProgressResult.status === 'fulfilled' && readingProgressResult.value.ok) {
      try {
        rProg = (await readingProgressResult.value.json()) as ReadingProgressRecord[];
      } catch {
        rProg = [];
      }
    }

    if (readingSessionsResult.status === 'fulfilled' && readingSessionsResult.value.ok) {
      try {
        rSessions = (await readingSessionsResult.value.json()) as ReadingPracticeRecord[];
      } catch {
        rSessions = [];
      }
    }

    if (alphabetsResult.status === 'fulfilled' && alphabetsResult.value.ok) {
      try {
        alphas = (await alphabetsResult.value.json()) as AlphabetPracticeRecord[];
      } catch {
        alphas = [];
      }
    }

    if (alphabetProgressResult.status === 'fulfilled' && alphabetProgressResult.value.ok) {
      try {
        aProg = (await alphabetProgressResult.value.json()) as UserAlphabetProgressItem[];
      } catch {
        aProg = [];
      }
    }

    if (skipProgressResult.status === 'fulfilled' && skipProgressResult.value.ok) {
      try {
        skips = (await skipProgressResult.value.json()) as LearningPathSkipProgress[];
      } catch {
        skips = [];
      }
    }

    setStartedCourses(courses);
    setPublishedPaths(paths);
    setPublishedOrganizers(organizers);
    setSubCategories(subs);
    setReadingProgress(rProg);
    setPublishedReadings(rSessions);
    setPublishedAlphabets(alphas);
    setAlphabetProgress(aProg);
    setSkipProgress(skips);
    setIsLoading(false);
  }, [uid]);

  useEffect(() => {
    void loadGuideData();
    const unsubscribe = subscribeLearningPathUpdates(() => {
      void loadGuideData();
    });
    const pollTimer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void loadGuideData();
      }
    }, 4000);

    return () => {
      unsubscribe();
      window.clearInterval(pollTimer);
    };
  }, [loadGuideData]);

  // Build top tabs: Connected Course Category Paths first, followed by any standalone Sub-Categories
  const guideTabs = useMemo<GuideViewTab[]>(() => {
    const tabs: GuideViewTab[] = [];
    const coveredSubIds = new Set<string>();
    const startedSubSet = new Set(startedCourses.map((c) => c.subCategoryId).filter(Boolean));

    for (const org of publishedOrganizers) {
      if ((org.connectedSubCategoryIds?.length ?? 0) === 0) continue;
      for (const sid of org.connectedSubCategoryIds) {
        coveredSubIds.add(sid);
      }
      const isStarted = org.connectedSubCategoryIds.some((sid) => startedSubSet.has(sid));
      const hasAnyPath = org.connectedSubCategoryIds.some((sid) =>
        publishedPaths.some((p) => p.subCategoryId === sid),
      );
      tabs.push({
        key: `org:${org.categoryId}`,
        kind: 'organizer',
        title: org.categoryTitle || org.title || 'Connected Learning Path',
        organizerId: org.id,
        categoryId: org.categoryId,
        isStarted,
        hasPath: hasAnyPath,
        themeColor: org.themeColor || '#000000',
      });
    }

    const standaloneMap = new Map<string, GuideViewTab>();

    for (const c of startedCourses) {
      if (!c.subCategoryId || coveredSubIds.has(c.subCategoryId)) continue;
      const matchedPath = publishedPaths.find((p) => p.subCategoryId === c.subCategoryId);
      const matchedSub = subCategories.find((s) => s.id === c.subCategoryId);
      standaloneMap.set(c.subCategoryId, {
        key: `sub:${c.subCategoryId}`,
        kind: 'subCategory',
        title:
          matchedPath?.subCategoryTitle ||
          matchedSub?.title ||
          c.subCategoryTitle ||
          'Course Sub-Category',
        subCategoryId: c.subCategoryId,
        isStarted: true,
        hasPath: Boolean(matchedPath),
        themeColor: matchedPath?.themeColor,
      });
    }

    for (const p of publishedPaths) {
      if (
        !p.subCategoryId ||
        coveredSubIds.has(p.subCategoryId) ||
        standaloneMap.has(p.subCategoryId)
      ) {
        continue;
      }
      const matchedSub = subCategories.find((s) => s.id === p.subCategoryId);
      standaloneMap.set(p.subCategoryId, {
        key: `sub:${p.subCategoryId}`,
        kind: 'subCategory',
        title: p.subCategoryTitle || matchedSub?.title || p.title,
        subCategoryId: p.subCategoryId,
        isStarted: false,
        hasPath: true,
        themeColor: p.themeColor,
      });
    }

    for (const s of subCategories) {
      if (!s.id || coveredSubIds.has(s.id) || standaloneMap.has(s.id)) continue;
      standaloneMap.set(s.id, {
        key: `sub:${s.id}`,
        kind: 'subCategory',
        title: s.title,
        subCategoryId: s.id,
        isStarted: false,
        hasPath: false,
      });
    }

    return [...tabs, ...Array.from(standaloneMap.values())];
  }, [publishedOrganizers, publishedPaths, startedCourses, subCategories]);

  useEffect(() => {
    if (guideTabs.length === 0) return;

    if (requestedCategoryId) {
      const catTabKey = `org:${requestedCategoryId}`;
      if (guideTabs.some((t) => t.key === catTabKey)) {
        if (selectedTabKey !== catTabKey) setSelectedTabKey(catTabKey);
        return;
      }
    }

    if (requestedSubCategoryId) {
      const parentOrg = publishedOrganizers.find((o) =>
        o.connectedSubCategoryIds.includes(requestedSubCategoryId),
      );
      if (parentOrg) {
        const orgKey = `org:${parentOrg.categoryId}`;
        if (guideTabs.some((t) => t.key === orgKey)) {
          if (selectedTabKey !== orgKey) setSelectedTabKey(orgKey);
          return;
        }
      }
      const subKey = `sub:${requestedSubCategoryId}`;
      if (guideTabs.some((t) => t.key === subKey)) {
        if (selectedTabKey !== subKey) setSelectedTabKey(subKey);
        return;
      }
    }

    if (selectedTabKey && guideTabs.some((t) => t.key === selectedTabKey)) {
      return;
    }

    const startedOrg = guideTabs.find((t) => t.kind === 'organizer' && t.isStarted && t.hasPath);
    const anyOrg = guideTabs.find((t) => t.kind === 'organizer' && t.hasPath);
    const startedWithPath = guideTabs.find((t) => t.isStarted && t.hasPath);
    const firstWithPath = guideTabs.find((t) => t.hasPath);
    const fallback = startedOrg ?? anyOrg ?? startedWithPath ?? firstWithPath ?? guideTabs[0];
    if (fallback) {
      setSelectedTabKey(fallback.key);
    }
  }, [guideTabs, publishedOrganizers, requestedCategoryId, requestedSubCategoryId, selectedTabKey]);

  const handleSelectTab = (tab: GuideViewTab) => {
    setSelectedTabKey(tab.key);
    const nextParams = new URLSearchParams();
    if (tab.kind === 'organizer' && tab.categoryId) {
      nextParams.set('categoryId', tab.categoryId);
    } else if (tab.subCategoryId) {
      nextParams.set('subCategoryId', tab.subCategoryId);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const activeTab = guideTabs.find((t) => t.key === selectedTabKey) ?? null;

  const activeOrganizer = useMemo(
    () =>
      activeTab?.kind === 'organizer'
        ? (publishedOrganizers.find((o) => o.categoryId === activeTab.categoryId) ?? null)
        : null,
    [activeTab, publishedOrganizers],
  );

  const activeStages = useMemo<ConnectedStageEntry[]>(() => {
    if (activeOrganizer) {
      return activeOrganizer.connectedSubCategoryIds.map((subId) => {
        const matchedPath = publishedPaths.find((p) => p.subCategoryId === subId) ?? null;
        const matchedSub = subCategories.find((s) => s.id === subId);
        const matchedStarted = startedCourses.find((c) => c.subCategoryId === subId);
        return {
          subCategoryId: subId,
          subCategoryTitle:
            matchedPath?.subCategoryTitle ||
            matchedSub?.title ||
            matchedStarted?.subCategoryTitle ||
            matchedPath?.title ||
            'Course Stage',
          path: matchedPath,
          nodes: matchedPath?.nodes ?? [],
          themeColor: matchedPath?.themeColor || activeOrganizer.themeColor || '#000000',
          accentColor: matchedPath?.accentColor || '#EC4899',
        };
      });
    }

    if (activeTab?.kind === 'subCategory' && activeTab.subCategoryId) {
      const subId = activeTab.subCategoryId;
      const matchedPath = publishedPaths.find((p) => p.subCategoryId === subId) ?? null;
      if (!matchedPath) return [];
      return [
        {
          subCategoryId: subId,
          subCategoryTitle: matchedPath.subCategoryTitle || activeTab.title,
          path: matchedPath,
          nodes: matchedPath.nodes ?? [],
          themeColor: matchedPath.themeColor || '#000000',
          accentColor: matchedPath.accentColor || '#EC4899',
        },
      ];
    }

    return [];
  }, [activeOrganizer, activeTab, publishedPaths, startedCourses, subCategories]);

  const completedReadingState = useMemo(() => {
    const local = readLocalCompletedReading(uid);
    const practiceIds = new Set<string>(local.readingPracticeIds);
    const nodeIds = new Set<string>(local.nodeIds);
    for (const rp of readingProgress) {
      if (rp.readingPracticeId) practiceIds.add(rp.readingPracticeId);
      for (const nid of rp.completedNodeIds ?? []) {
        if (nid) nodeIds.add(nid);
      }
    }
    return { practiceIds, nodeIds };
  }, [readingProgress, uid]);

  const completedLocalNodes = useMemo(
    () => new Set<string>(readLocalCompletedPathNodes(uid)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publishedPaths, readingProgress, startedCourses, uid],
  );

  const skippedNodeIds = useMemo(() => readPassedSkipNodeIds(skipProgress), [skipProgress]);

  const getCompletedExamLevelsForSub = useCallback(
    (subId: string): number[] => {
      if (!subId) return [];
      const fromApi =
        startedCourses.find((c) => c.subCategoryId === subId)?.completedLevelNumbers ?? [];
      try {
        const raw =
          localStorage.getItem(`knowmili_completed_levels_${uid}_${subId}`) ??
          localStorage.getItem(`knowmili_completed_levels_${subId}`);
        if (!raw) return fromApi;
        const localNums = JSON.parse(raw) as number[];
        return Array.from(new Set([...fromApi, ...localNums]));
      } catch {
        return fromApi;
      }
    },
    [startedCourses, uid],
  );

  const isPathNodeCompleted = useCallback(
    (node: LearningPathNode, stageSubCategoryId: string): boolean => {
      if (completedLocalNodes.has(node.id) || skippedNodeIds.has(node.id)) return true;
      const ct = resolveNodeContentType(node);

      if (ct === 'reading') {
        if (completedReadingState.nodeIds.has(node.id)) return true;
        if (
          node.readingPracticeId &&
          completedReadingState.practiceIds.has(node.readingPracticeId)
        ) {
          return true;
        }
        return false;
      }

      if (ct === 'alphabet') {
        const targetAlphaId = node.alphabetPracticeId || publishedAlphabets[0]?.id || '';
        if (!targetAlphaId) return false;
        const alphaSet = publishedAlphabets.find((a) => a.id === targetAlphaId);
        if (!alphaSet) return false;
        const apiDone =
          alphabetProgress.find((p) => p.practiceId === targetAlphaId)?.completedCharacterIds ?? [];
        const localDone = readLocalCompletedCharIds(uid, targetAlphaId);
        const doneChars = new Set<string>([...apiDone, ...localDone]);
        const requiredChars = node.alphabetSubTopicId
          ? (alphaSet.characters ?? []).filter((c) => c.subTopicId === node.alphabetSubTopicId)
          : (alphaSet.characters ?? []);
        return requiredChars.length > 0 && requiredChars.every((c) => doneChars.has(c.id));
      }

      if (ct === 'theory') {
        return (
          completedLocalNodes.has(node.id) ||
          (Boolean(node.theoryId) && completedLocalNodes.has(`theory:${node.theoryId}`))
        );
      }

      const targetExamSub = node.examSubCategoryId || stageSubCategoryId;
      return getCompletedExamLevelsForSub(targetExamSub).includes(node.levelNumber);
    },
    [
      alphabetProgress,
      completedLocalNodes,
      completedReadingState,
      getCompletedExamLevelsForSub,
      publishedAlphabets,
      skippedNodeIds,
      uid,
    ],
  );

  const evaluatedStages = useMemo(() => {
    const enforceLock = activeOrganizer ? activeOrganizer.enforceSequentialLock !== false : true;
    let allPreviousStagesDone = true;

    return activeStages.map((stage) => {
      const levelsSeparate = courseSubscriptionIds.includes(stage.subCategoryId);
      const stageUnlocked = isAdmin || levelsSeparate || !enforceLock || allPreviousStagesDone;
      const completedInStage = stage.nodes.filter((n) =>
        isPathNodeCompleted(n, stage.subCategoryId),
      ).length;
      const isStageDone = stage.nodes.length > 0 ? completedInStage >= stage.nodes.length : true;

      if (!isStageDone) {
        allPreviousStagesDone = false;
      }

      return {
        ...stage,
        stageUnlocked,
        completedInStage,
        isStageDone: stage.nodes.length > 0 && completedInStage >= stage.nodes.length,
      };
    });
  }, [activeOrganizer, activeStages, courseSubscriptionIds, isAdmin, isPathNodeCompleted]);

  const totalNodesAcrossView = useMemo(
    () => evaluatedStages.reduce((sum, s) => sum + s.nodes.length, 0),
    [evaluatedStages],
  );

  const completedNodesCount = useMemo(
    () => evaluatedStages.reduce((sum, s) => sum + s.completedInStage, 0),
    [evaluatedStages],
  );

  const readingEarnedXp = useMemo(
    () => readingProgress.reduce((sum, item) => sum + (item.xpEarned ?? 0), 0),
    [readingProgress],
  );
  const alphabetEarnedXp = useMemo(
    () => alphabetProgress.reduce((sum, item) => sum + (item.xpEarned ?? 0), 0),
    [alphabetProgress],
  );
  const totalXp = useMemo(
    () =>
      startedCourses.reduce((sum, item) => sum + (item.xpEarned ?? 0), 0) +
      readingEarnedXp +
      alphabetEarnedXp,
    [alphabetEarnedXp, readingEarnedXp, startedCourses],
  );
  const activeXp = totalXp;
  const lessonsLeftForLeaderboard = Math.max(0, 2 - completedNodesCount);

  // Mouse parallax + sparkle trail + drag-to-pan handlers on the adventure map viewport
  const handleMapPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = mapViewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * -28;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * -20;
    el.style.setProperty('--map-px', `${nx.toFixed(1)}px`);
    el.style.setProperty('--map-py', `${ny.toFixed(1)}px`);

    // Subtle sparkle trail on mouse move
    const now = performance.now();
    if (now - lastSparkleRef.current > 85) {
      lastSparkleRef.current = now;
      const id = ++sparkleIdRef.current;
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const color = SPARKLE_COLORS[id % SPARKLE_COLORS.length] ?? '#F472B6';
      const size = 8 + (id % 6);
      setSparkles((prev) => [...prev.slice(-10), { id, x: sx, y: sy, color, size }]);
      window.setTimeout(() => {
        setSparkles((prev) => prev.filter((s) => s.id !== id));
      }, 740);
    }

    // Grab-to-pan vertical scrolling when dragging empty canvas
    if (isPanning && panStartRef.current && !draggingAvatar) {
      const dy = e.clientY - panStartRef.current.y;
      if (panStartRef.current.scrollEl) {
        panStartRef.current.scrollEl.scrollTop = panStartRef.current.scrollTop - dy;
      } else {
        window.scrollTo({ top: panStartRef.current.scrollTop - dy });
      }
    }
  };

  const handleMapPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, [data-avatar-token="true"]')) return;
    const scrollEl = mapViewportRef.current?.closest('main') as HTMLElement | null;
    setIsPanning(true);
    panStartRef.current = {
      y: e.clientY,
      scrollTop: scrollEl ? scrollEl.scrollTop : window.scrollY,
      scrollEl,
    };
  };

  const handleMapPointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
    }
  };

  // Global pointer tracking while dragging the Player Avatar Token onto any unlocked node!
  useEffect(() => {
    if (!draggingAvatar) return;

    const handleMove = (e: PointerEvent) => {
      setAvatarDragPos({ x: e.clientX, y: e.clientY });
      const elUnder = document.elementFromPoint(e.clientX, e.clientY);
      const dropEl = elUnder?.closest?.('[data-drop-key]') as HTMLElement | null;
      setHoveredDropKey(dropEl?.dataset.dropKey ?? null);
    };

    const handleUp = (e: PointerEvent) => {
      const elUnder = document.elementFromPoint(e.clientX, e.clientY);
      const dropEl = elUnder?.closest?.('[data-drop-key]') as HTMLElement | null;
      const key = dropEl?.dataset.dropKey;
      setDraggingAvatar(false);
      setAvatarDragPos(null);
      setHoveredDropKey(null);

      if (key) {
        const handler = dropHandlersRef.current.get(key);
        if (handler) {
          setDropNotice('Launching level...');
          window.setTimeout(() => setDropNotice(null), 1600);
          handler();
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [draggingAvatar]);

  const themeCfg = WORLD_THEME_CONFIG[worldTheme];
  const isDarkWorld = !themeCfg.textDark;

  // Clear and rebuild drop handler registry on render
  dropHandlersRef.current.clear();

  const scrollToActiveNode = () => {
    const activeEl = document.querySelector('[data-active-step="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <div className="mx-auto grid max-w-[1440px] gap-6 xl:grid-cols-12">
      {/* LEFT / CENTER: Interactive Candy-Crush-Inspired Japanese Adventure World Map */}
      <div className="flex flex-col gap-4 xl:col-span-8">
        {/* Top Course Selector Pills + World Theme Switcher Bar */}
        <div className="sw-tactile-card flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-black/[0.06] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {guideTabs.length > 0 ? (
              guideTabs.map((tab) => {
                const isSelected = tab.key === selectedTabKey;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectTab(tab)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                      isSelected
                        ? 'bg-[#111111] text-white shadow-sm'
                        : 'bg-[#F4F4F7] text-neutral-600 hover:bg-black/10 hover:text-[#111111]'
                    }`}
                  >
                    {tab.kind === 'organizer' && <Link2 className="h-3.5 w-3.5" />}
                    <span>{tab.title}</span>
                  </button>
                );
              })
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#111111]">
                <Compass className="h-4 w-4 text-violet-600" />
                Adventure Learning Map
              </span>
            )}
          </div>

          {/* World Theme Mood Switcher */}
          <div className="flex items-center gap-1 rounded-full bg-[#F4F4F7] p-1">
            {(['sakura', 'lagoon', 'twilight'] as AdventureWorldTheme[]).map((t) => {
              const cfg = WORLD_THEME_CONFIG[t];
              const active = worldTheme === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setWorldTheme(t)}
                  title={cfg.label}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                    active
                      ? 'bg-white text-[#111111] shadow-xs'
                      : 'text-neutral-500 hover:text-[#111111]'
                  }`}
                >
                  <span>{cfg.emoji}</span>
                  <span className="hidden sm:inline">{cfg.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Adventure World Canvas */}
        <div
          ref={mapViewportRef}
          onPointerMove={handleMapPointerMove}
          onPointerDown={handleMapPointerDown}
          onPointerUp={handleMapPointerUp}
          onPointerLeave={handleMapPointerUp}
          className={`adv-map-viewport relative rounded-[30px] border-2 border-white/80 shadow-[0_18px_50px_rgba(17,24,39,0.12)] ${
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Illustrated Multi-Layer Parallax Background Environment */}
          <AdventureMapEnvironment theme={worldTheme} />

          {/* Subtle Mouse Sparkle Trail Layer */}
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
            {sparkles.map((sp) => (
              <svg
                key={sp.id}
                className="adv-mouse-sparkle"
                style={{ left: sp.x, top: sp.y, width: sp.size, height: sp.size }}
                viewBox="0 0 16 16"
              >
                <path
                  d="M8 0 L9.8 6.2 L16 8 L9.8 9.8 L8 16 L6.2 9.8 L0 8 L6.2 6.2 Z"
                  fill={sp.color}
                />
              </svg>
            ))}
          </div>

          {/* Dragging Helper Toast */}
          {(draggingAvatar || dropNotice) && (
            <div className="pointer-events-none sticky top-3 z-30 flex justify-center px-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#111111]/90 px-4 py-1.5 text-xs font-extrabold text-white shadow-xl backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {dropNotice ??
                    (hoveredDropKey
                      ? 'Release to jump into this level!'
                      : 'Drag your avatar onto any glowing unlocked level pad!')}
                </span>
              </div>
            </div>
          )}

          {/* Foreground Map Content */}
          <div className="relative z-10 px-3 pt-5 pb-24 sm:px-6 sm:pt-7">
            <div className="mx-auto max-w-[640px]">
              {isLoading ? (
                <div className="rounded-[24px] bg-white/85 p-10 text-center text-xs font-extrabold text-neutral-600 shadow-lg backdrop-blur-md">
                  Loading your Japanese adventure world...
                </div>
              ) : evaluatedStages.length > 0 ? (
                <div className="space-y-8">
                  {/* Master Connected Course Banner (Storybook Header) */}
                  {activeOrganizer && (
                    <div
                      className="adv-ribbon-banner space-y-3 rounded-[26px] border-2 border-white/60 p-5 text-white backdrop-blur-xs"
                      style={{ background: themeCfg.ribbonBg }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <Link
                            to={`/${uid}/dashboard`}
                            className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-white/90 uppercase hover:underline"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            <span>{activeOrganizer.categoryTitle || 'Connected Course Path'}</span>
                          </Link>
                          <h1 className="mt-1 text-lg font-black tracking-tight sm:text-xl">
                            {activeOrganizer.title}
                          </h1>
                          {activeOrganizer.description && (
                            <p className="mt-1 text-xs font-medium text-white/90">
                              {activeOrganizer.description}
                            </p>
                          )}
                        </div>

                        <span className="inline-flex items-center gap-1 rounded-full bg-white/25 px-3 py-1 text-xs font-black backdrop-blur-xs">
                          <Star className="h-3.5 w-3.5 fill-amber-300 text-amber-300" />
                          {completedNodesCount}/{totalNodesAcrossView} Steps
                        </span>
                      </div>

                      {evaluatedStages.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/25 pt-3">
                          {evaluatedStages.map((st, sIdx) => (
                            <button
                              key={st.subCategoryId}
                              type="button"
                              onClick={() => {
                                const el = document.getElementById(
                                  `guide-stage-${st.subCategoryId}`,
                                );
                                el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                                st.isStageDone
                                  ? 'bg-emerald-400 text-[#111111] shadow-xs'
                                  : st.stageUnlocked
                                    ? 'bg-white text-[#111111] shadow-xs'
                                    : 'bg-black/20 text-white/80'
                              }`}
                            >
                              <span>
                                {sIdx + 1}. {st.subCategoryTitle}
                              </span>
                              {st.isStageDone ? (
                                <Check className="h-3 w-3 stroke-[3]" />
                              ) : !st.stageUnlocked ? (
                                <Lock className="h-2.5 w-2.5" />
                              ) : null}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Multi-Stage Winding Candy-Road Adventure Map */}
                  <div className="flex flex-col items-center gap-6">
                    {evaluatedStages.map((stage, stageIdx) => {
                      const nextStage = evaluatedStages[stageIdx + 1] ?? null;

                      // Compute SVG S-curve positions for every node in this stage
                      const positionedNodes = stage.nodes.map((node, idx) => {
                        const x = getNodeCurveX(idx, node.offsetPx);
                        const y = TOP_PAD + idx * STEP_VERTICAL_SPACING;
                        const skipCoords = node.skipNode?.paperId ? getSkipNodeCoords(x, y) : null;
                        return { node, idx, x, y, skipCoords };
                      });

                      const stageSvgHeight =
                        stage.nodes.length > 0
                          ? TOP_PAD + (stage.nodes.length - 1) * STEP_VERTICAL_SPACING + 150
                          : 0;

                      return (
                        <div
                          key={stage.subCategoryId}
                          id={`guide-stage-${stage.subCategoryId}`}
                          className="flex w-full flex-col items-center"
                        >
                          {/* Painted Storybook Ribbon Stage Banner (Like "Bubblegum Hill" in Image 2) */}
                          <div
                            className={`adv-ribbon-banner flex w-full flex-wrap items-center justify-between gap-3 rounded-[24px] border-2 border-white/75 px-5 py-4 text-white transition ${
                              !stage.stageUnlocked ? 'opacity-80' : ''
                            }`}
                            style={{ background: themeCfg.ribbonBg }}
                          >
                            <div className="min-w-0 flex-1">
                              {!activeOrganizer ? (
                                <Link
                                  to={`/${uid}/dashboard`}
                                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-white/90 uppercase hover:underline"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                  <span>{stage.subCategoryTitle}</span>
                                </Link>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase">
                                  {!stage.stageUnlocked && <Lock className="h-2.5 w-2.5" />}
                                  World {stageIdx + 1} of {evaluatedStages.length}
                                </span>
                              )}

                              <h2 className="mt-1 text-base font-black tracking-tight sm:text-lg">
                                {activeOrganizer
                                  ? stage.subCategoryTitle
                                  : stage.path?.title || stage.subCategoryTitle}
                              </h2>
                              {stage.path?.description && (
                                <p className="mt-0.5 text-xs font-medium text-white/90">
                                  {stage.path.description}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-3 py-1 text-xs font-black">
                                <Crown className="h-3.5 w-3.5 text-amber-300" />
                                {stage.completedInStage}/{stage.nodes.length}
                              </span>
                              {stage.stageUnlocked && (
                                <Link
                                  to={`/${uid}/exam/${stage.subCategoryId}`}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-black tracking-wider text-[#111111] uppercase shadow-sm transition hover:scale-105"
                                >
                                  <BookOpen className="h-3.5 w-3.5" />
                                  <span>Exam</span>
                                </Link>
                              )}
                            </div>
                          </div>

                          {/* Winding S-Curve Game Map Area */}
                          {stage.nodes.length === 0 ? (
                            <div className="my-5 w-full rounded-[22px] bg-white/85 p-6 text-center text-xs font-bold text-neutral-600 shadow-md backdrop-blur-md">
                              No path nodes configured for <strong>{stage.subCategoryTitle}</strong>{' '}
                              yet.
                            </div>
                          ) : (
                            <div
                              className="relative mt-2 w-full"
                              style={{ height: `${stageSvgHeight}px` }}
                            >
                              {/* SVG Winding Striped Candy-Ribbon Adventure Road */}
                              <svg
                                viewBox={`0 0 ${MAP_WIDTH} ${stageSvgHeight}`}
                                preserveAspectRatio="none"
                                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                              >
                                {/* Main S-Curve Road Segments */}
                                {positionedNodes.map((curr, i) => {
                                  const next = positionedNodes[i + 1];
                                  if (!next) return null;
                                  const d = buildCurvedPath(curr.x, curr.y, next.x, next.y);
                                  const currDone = isPathNodeCompleted(
                                    curr.node,
                                    stage.subCategoryId,
                                  );
                                  const levelsSeparate = courseSubscriptionIds.includes(
                                    stage.subCategoryId,
                                  );
                                  const segmentUnlocked =
                                    levelsSeparate || (stage.stageUnlocked && currDone);

                                  return (
                                    <g key={`road-${curr.node.id}`}>
                                      {/* Roadbed drop shadow */}
                                      <path
                                        d={d}
                                        fill="none"
                                        stroke={themeCfg.roadShadow}
                                        strokeWidth="26"
                                        strokeLinecap="round"
                                        transform="translate(0, 6)"
                                      />
                                      {/* Crisp white ribbon road base */}
                                      <path
                                        d={d}
                                        fill="none"
                                        stroke={segmentUnlocked ? themeCfg.roadBase : '#E2E8F0'}
                                        strokeWidth="22"
                                        strokeLinecap="round"
                                      />
                                      {/* Candy-striped animated dashed overlay */}
                                      <path
                                        d={d}
                                        fill="none"
                                        stroke={
                                          segmentUnlocked
                                            ? currDone
                                              ? '#10B981'
                                              : themeCfg.roadStripe
                                            : '#CBD5E1'
                                        }
                                        strokeWidth="12"
                                        strokeDasharray="16 20"
                                        strokeLinecap="round"
                                        className={segmentUnlocked ? 'adv-road-flow' : ''}
                                      />
                                    </g>
                                  );
                                })}

                                {/* Curved Side Branches Leading to Skip Exam Islands */}
                                {positionedNodes.map(({ node, x, y, skipCoords }) => {
                                  if (!skipCoords) return null;
                                  const d = buildCurvedPath(x, y, skipCoords.x, skipCoords.y);
                                  return (
                                    <g key={`skip-road-${node.id}`}>
                                      <path
                                        d={d}
                                        fill="none"
                                        stroke="rgba(217, 119, 6, 0.25)"
                                        strokeWidth="12"
                                        strokeLinecap="round"
                                        transform="translate(0, 4)"
                                      />
                                      <path
                                        d={d}
                                        fill="none"
                                        stroke="#FDE68A"
                                        strokeWidth="8"
                                        strokeDasharray="10 10"
                                        strokeLinecap="round"
                                      />
                                    </g>
                                  );
                                })}
                              </svg>

                              {/* Positioned Interactive 3D Stepping-Stone Nodes */}
                              {positionedNodes.map(({ node, idx, x, y, skipCoords }) => {
                                const isCompleted = isPathNodeCompleted(node, stage.subCategoryId);
                                const prevNode = stage.nodes[idx - 1];
                                const prevDone =
                                  idx === 0
                                    ? true
                                    : prevNode
                                      ? isPathNodeCompleted(prevNode, stage.subCategoryId)
                                      : true;
                                const levelsSeparate = courseSubscriptionIds.includes(
                                  stage.subCategoryId,
                                );
                                const isUnlocked =
                                  isAdmin || levelsSeparate || (stage.stageUnlocked && prevDone);
                                const isActive = isUnlocked && !isCompleted;
                                const ct = resolveNodeContentType(node);

                                const resolvedReadingId =
                                  node.readingPracticeId || publishedReadings[0]?.id || '';
                                const resolvedAlphabetId =
                                  node.alphabetPracticeId || publishedAlphabets[0]?.id || '';
                                const resolvedExamSubId =
                                  node.examSubCategoryId || stage.subCategoryId;

                                const isTargetMissing =
                                  (ct === 'reading' && !resolvedReadingId) ||
                                  (ct === 'alphabet' && !resolvedAlphabetId) ||
                                  (ct === 'theory' && !node.theoryId) ||
                                  (ct === 'merged_exam' && !node.mergedExamId) ||
                                  (ct === 'game' && !node.gameId);

                                const handleNodeClick = () => {
                                  const guideSub = stage.subCategoryId;
                                  const startLesson = () => {
                                    if (ct === 'reading') {
                                      if (!resolvedReadingId) return;
                                      void navigate(
                                        `/${uid}/foundation/reading/${encodeURIComponent(resolvedReadingId)}?subCategoryId=${encodeURIComponent(guideSub)}&nodeId=${encodeURIComponent(node.id)}&level=${idx + 1}`,
                                      );
                                      return;
                                    }
                                    if (ct === 'alphabet') {
                                      if (!resolvedAlphabetId) return;
                                      const params = new URLSearchParams();
                                      if (node.alphabetSubTopicId) {
                                        params.set('topic', node.alphabetSubTopicId);
                                      }
                                      if (guideSub) {
                                        params.set('guideSubCategoryId', guideSub);
                                      }
                                      const qs = params.toString();
                                      void navigate(
                                        `/${uid}/foundation/alphabet/${encodeURIComponent(resolvedAlphabetId)}${qs ? `?${qs}` : ''}`,
                                      );
                                      return;
                                    }
                                    if (ct === 'theory') {
                                      if (!node.theoryId) return;
                                      void navigate(
                                        `/${uid}/foundation/theory/${encodeURIComponent(node.theoryId)}?subCategoryId=${encodeURIComponent(guideSub)}&nodeId=${encodeURIComponent(node.id)}&level=${idx + 1}&xp=${node.xp}`,
                                      );
                                      return;
                                    }
                                    if (ct === 'merged_exam') {
                                      if (!node.mergedExamId) return;
                                      void navigate(
                                        `/${uid}/explore/complete-exams?mergedExamId=${encodeURIComponent(node.mergedExamId)}`,
                                      );
                                      return;
                                    }
                                    if (ct === 'game') {
                                      if (!node.gameId) return;
                                      void navigate(
                                        `/${uid}/dashboard/games-store?game=${encodeURIComponent(node.gameId)}`,
                                      );
                                      return;
                                    }
                                    void navigate(
                                      `/${uid}/exam/${encodeURIComponent(resolvedExamSubId)}?level=${node.levelNumber}`,
                                    );
                                  };
                                  if (node.skipNode?.paperId && !isCompleted) {
                                    setSkipOffer({
                                      node,
                                      subCategoryId: guideSub,
                                      continueLesson: startLesson,
                                    });
                                    return;
                                  }
                                  startLesson();
                                };

                                const mainDropKey = `step:${stage.subCategoryId}:${node.id}`;
                                if (isUnlocked && !isTargetMissing) {
                                  dropHandlersRef.current.set(mainDropKey, handleNodeClick);
                                }

                                const skipDropKey = `skip:${stage.subCategoryId}:${node.id}`;
                                const handleSkipClick = () => {
                                  void navigate(
                                    `/${uid}/learning-path/skip/${encodeURIComponent(stage.subCategoryId)}/${encodeURIComponent(node.id)}`,
                                  );
                                };
                                if (node.skipNode?.paperId && (isUnlocked || isCompleted)) {
                                  dropHandlersRef.current.set(skipDropKey, handleSkipClick);
                                }

                                const activeCalloutLabel =
                                  ct === 'reading'
                                    ? 'READ ALOUD'
                                    : ct === 'alphabet'
                                      ? 'PRACTICE LETTERS'
                                      : ct === 'theory'
                                        ? 'READ THEORY'
                                        : ct === 'merged_exam'
                                          ? 'START EXAM'
                                          : ct === 'game'
                                            ? 'PLAY GAME'
                                            : 'START';

                                const typeMetaLabel =
                                  ct === 'reading'
                                    ? 'VOICE READING'
                                    : ct === 'alphabet'
                                      ? node.alphabetSubTopicTitle
                                        ? `ALPHABET (${node.alphabetSubTopicTitle})`
                                        : 'ALPHABET'
                                      : ct === 'theory'
                                        ? 'THEORY'
                                        : ct === 'merged_exam'
                                          ? 'COMPLETE EXAM'
                                          : ct === 'game'
                                            ? 'LEARNING GAME'
                                            : `EXAM LEVEL ${node.levelNumber}`;

                                // Glossy Candy Pad Palette (Active Magenta, Completed Gold, Locked Frosted Lavender)
                                const padFill = isActive
                                  ? 'linear-gradient(180deg, #F472B6 0%, #EC4899 55%, #DB2777 100%)'
                                  : isCompleted
                                    ? 'linear-gradient(180deg, #FCD34D 0%, #F59E0B 55%, #D97706 100%)'
                                    : isUnlocked
                                      ? 'linear-gradient(180deg, #60A5FA 0%, #3B82F6 60%, #2563EB 100%)'
                                      : 'linear-gradient(180deg, #CBD5E1 0%, #94A3B8 100%)';

                                const padLip = isActive
                                  ? '#9D174D'
                                  : isCompleted
                                    ? '#92400E'
                                    : isUnlocked
                                      ? '#1D4ED8'
                                      : '#64748B';

                                const leftPct = `${(x / MAP_WIDTH) * 100}%`;
                                const isMainDropTarget =
                                  draggingAvatar && isUnlocked && !isTargetMissing;
                                const isMainHovered = hoveredDropKey === mainDropKey;

                                return (
                                  <div key={node.id}>
                                    {/* Main Stepping-Stone Pad */}
                                    <div
                                      data-active-step={isActive ? 'true' : undefined}
                                      data-drop-key={
                                        isUnlocked && !isTargetMissing ? mainDropKey : undefined
                                      }
                                      className="absolute -translate-x-1/2 -translate-y-1/2"
                                      style={{
                                        left: leftPct,
                                        top: `${y}px`,
                                        zIndex: isActive ? 18 : 12,
                                      }}
                                    >
                                      <div className="relative flex flex-col items-center">
                                        {/* Floating Checkered Finish Flag on Active Node (Image 2 nod) */}
                                        {isActive && (
                                          <div className="adv-sway pointer-events-none absolute -top-9 -right-10 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-black text-rose-600 shadow-md">
                                            <Flag className="h-3 w-3 fill-rose-500 text-rose-600" />
                                            <span>GO!</span>
                                          </div>
                                        )}

                                        {/* DRAGGABLE PLAYER AVATAR TOKEN sitting on the active node! */}
                                        {isActive && !draggingAvatar && (
                                          <div
                                            data-avatar-token="true"
                                            role="button"
                                            tabIndex={0}
                                            title="Drag & drop your avatar onto any unlocked level!"
                                            onPointerDown={(ev) => {
                                              ev.stopPropagation();
                                              setDraggingAvatar(true);
                                              setAvatarDragPos({ x: ev.clientX, y: ev.clientY });
                                            }}
                                            className="adv-avatar-float group absolute -top-20 z-20 flex flex-col items-center"
                                          >
                                            <div className="mb-1 rounded-full bg-[#111111] px-2.5 py-0.5 text-[9.5px] font-black tracking-wider whitespace-nowrap text-white shadow-md">
                                              {activeCalloutLabel}
                                            </div>
                                            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border-[3px] border-sky-400 bg-gradient-to-br from-violet-600 via-fuchsia-500 to-amber-400 text-sm font-black text-white shadow-[0_8px_18px_rgba(124,58,237,0.45)] transition group-hover:scale-110">
                                              <span>{avatarInitials}</span>
                                              <span className="absolute -bottom-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-black text-[#111111] ring-2 ring-white">
                                                {idx + 1}
                                              </span>
                                              <GripHorizontal className="absolute -top-2 -right-2 h-4 w-4 rounded-full bg-white p-0.5 text-[#111111] shadow-xs" />
                                            </div>
                                            <div className="h-0 w-0 border-x-[6px] border-t-[7px] border-x-transparent border-t-sky-400" />
                                          </div>
                                        )}

                                        {/* Completed Floating Mini Golden Crown (Image 2 style) */}
                                        {isCompleted && (
                                          <div className="adv-bob pointer-events-none absolute -top-6 z-10">
                                            <Crown className="h-6 w-6 fill-amber-300 text-amber-600 drop-shadow-sm" />
                                          </div>
                                        )}

                                        {/* Pulsing Aura / Drag-Drop Landing Beacon */}
                                        {isActive && (
                                          <span className="adv-active-pulse pointer-events-none absolute h-20 w-20 rounded-full bg-pink-400/50" />
                                        )}
                                        {isMainDropTarget && (
                                          <span
                                            className={`adv-drop-beacon pointer-events-none absolute -inset-3 rounded-full border-4 ${
                                              isMainHovered
                                                ? 'border-emerald-400 bg-emerald-300/35'
                                                : 'border-amber-300 bg-amber-200/20'
                                            }`}
                                          />
                                        )}

                                        {/* 3D Glossy Stepping-Stone Button */}
                                        <button
                                          type="button"
                                          disabled={!isUnlocked || isTargetMissing}
                                          onClick={handleNodeClick}
                                          aria-label={`Step ${idx + 1}: ${node.title}`}
                                          className={`adv-pad-3d relative flex h-[70px] w-[78px] items-center justify-center rounded-[50%/44%] border-2 border-white/80 text-white ${
                                            !isUnlocked || isTargetMissing
                                              ? 'cursor-not-allowed opacity-75'
                                              : 'cursor-pointer'
                                          } ${isMainHovered ? 'scale-110 ring-4 ring-emerald-400' : ''}`}
                                          style={
                                            {
                                              background: padFill,
                                              '--pad-lip': padLip,
                                            } as React.CSSProperties
                                          }
                                        >
                                          {ct === 'game' ? (
                                            <GamePathNodeIcon
                                              gameId={node.gameId}
                                              className="h-7 w-7 text-white drop-shadow-xs"
                                            />
                                          ) : (
                                            <LearningPathNodeIcon
                                              nodeType={node.nodeType}
                                              nodeIcon={node.nodeIcon}
                                              className="h-7 w-7 text-white drop-shadow-xs"
                                            />
                                          )}

                                          {isCompleted && (
                                            <span
                                              title="Completed"
                                              className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white shadow"
                                            >
                                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                                            </span>
                                          )}

                                          {!isUnlocked && (
                                            <span
                                              title="Locked"
                                              className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800 text-white ring-2 ring-white shadow"
                                            >
                                              <Lock className="h-3 w-3" />
                                            </span>
                                          )}
                                        </button>

                                        {/* 3 Twinkling Golden Stars Underneath Completed Levels (Image 2 style!) */}
                                        {isCompleted && (
                                          <div className="mt-1.5 flex items-center gap-0.5">
                                            {[0, 1, 2].map((s) => (
                                              <Star
                                                key={s}
                                                className={`adv-star-twinkle h-3.5 w-3.5 fill-amber-400 text-amber-600 drop-shadow-2xs ${
                                                  s === 1 ? '-translate-y-0.5 h-4 w-4' : ''
                                                }`}
                                                style={{ animationDelay: `${s * 0.25}s` }}
                                              />
                                            ))}
                                          </div>
                                        )}

                                        {/* Crisp Floating Label Pill */}
                                        <div
                                          className={`mt-2 max-w-[190px] rounded-2xl px-3 py-1 text-center shadow-sm backdrop-blur-md ${
                                            isDarkWorld
                                              ? 'bg-[#111111]/70 text-white ring-1 ring-white/15'
                                              : 'bg-white/90 text-[#111111] ring-1 ring-black/[0.06]'
                                          }`}
                                        >
                                          <p className="truncate text-[11px] font-black leading-tight">
                                            {ct === 'exam_level'
                                              ? `L${node.levelNumber}: ${node.title}`
                                              : `Step ${idx + 1}: ${node.title}`}
                                          </p>
                                          <p
                                            className={`mt-0.5 text-[9.5px] font-bold ${
                                              isDarkWorld ? 'text-amber-200/90' : 'text-neutral-500'
                                            }`}
                                          >
                                            {typeMetaLabel} · +{node.xp} XP
                                          </p>
                                          {pathStepCompletionLabel(
                                            isCompleted,
                                            skippedNodeIds.has(node.id),
                                          ) && (
                                            <p className="text-[9.5px] font-black text-emerald-600">
                                              {pathStepCompletionLabel(
                                                isCompleted,
                                                skippedNodeIds.has(node.id),
                                              )}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* Side Island Boss / Skip Exam 3D Pad */}
                                    {node.skipNode?.paperId && skipCoords && (
                                      <div
                                        data-drop-key={
                                          isUnlocked || isCompleted ? skipDropKey : undefined
                                        }
                                        className="absolute -translate-x-1/2 -translate-y-1/2"
                                        style={{
                                          left: `${(skipCoords.x / MAP_WIDTH) * 100}%`,
                                          top: `${skipCoords.y}px`,
                                          zIndex: 13,
                                        }}
                                      >
                                        <div className="relative flex flex-col items-center">
                                          {draggingAvatar && (isUnlocked || isCompleted) && (
                                            <span
                                              className={`adv-drop-beacon pointer-events-none absolute -inset-2.5 rounded-full border-4 ${
                                                hoveredDropKey === skipDropKey
                                                  ? 'border-emerald-400 bg-emerald-300/35'
                                                  : 'border-violet-400 bg-violet-300/20'
                                              }`}
                                            />
                                          )}

                                          <button
                                            type="button"
                                            disabled={!isUnlocked && !isCompleted}
                                            onClick={handleSkipClick}
                                            aria-label={`Skip ${node.title}`}
                                            className={`adv-pad-3d relative flex h-[54px] w-[62px] items-center justify-center rounded-[50%/44%] border-2 border-white/80 text-white ${
                                              !isUnlocked && !isCompleted
                                                ? 'cursor-not-allowed opacity-65'
                                                : 'cursor-pointer'
                                            }`}
                                            style={
                                              {
                                                background: isCompleted
                                                  ? 'linear-gradient(180deg, #A78BFA 0%, #7C3AED 100%)'
                                                  : 'linear-gradient(180deg, #FBBF24 0%, #F59E0B 55%, #EA580C 100%)',
                                                '--pad-lip': isCompleted ? '#5B21B6' : '#9A3412',
                                              } as React.CSSProperties
                                            }
                                          >
                                            <LearningPathNodeIcon
                                              nodeType="checkpoint"
                                              nodeIcon={node.skipNode.nodeIcon || 'target'}
                                              className="h-5 w-5 text-white"
                                            />
                                            {!isUnlocked && !isCompleted && (
                                              <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-white ring-2 ring-white">
                                                <Lock className="h-2.5 w-2.5" />
                                              </span>
                                            )}
                                          </button>

                                          <div
                                            className={`mt-1.5 max-w-[138px] rounded-xl px-2 py-0.5 text-center shadow-xs backdrop-blur-md ${
                                              isDarkWorld
                                                ? 'bg-[#111111]/75 text-amber-200 ring-1 ring-white/15'
                                                : 'bg-white/90 text-[#111111] ring-1 ring-amber-200'
                                            }`}
                                          >
                                            <p className="truncate text-[10px] font-extrabold">
                                              Skip:{' '}
                                              {node.skipNode.title || node.skipNode.paperTitle}
                                            </p>
                                            <p className="text-[9px] font-bold opacity-75">
                                              Pass {node.skipNode.passingScore}% to skip
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Continuous Storybook Bridge Connecting Stages */}
                          {nextStage && (
                            <div className="my-2 flex w-full flex-col items-center">
                              <div
                                className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-[11px] font-black shadow-md backdrop-blur-md ${
                                  stage.isStageDone
                                    ? 'border-emerald-400 bg-emerald-50/95 text-emerald-800'
                                    : 'border-white/80 bg-white/90 text-neutral-700'
                                }`}
                              >
                                {stage.isStageDone ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 stroke-[3] text-emerald-600" />
                                    <span>
                                      {stage.subCategoryTitle} Complete &rarr; Next:{' '}
                                      <strong>{nextStage.subCategoryTitle}</strong>
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Link2 className="h-3.5 w-3.5 text-violet-500" />
                                    <span>
                                      Finish {stage.subCategoryTitle} &rarr; Unlocks{' '}
                                      <strong>{nextStage.subCategoryTitle}</strong>
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-[26px] bg-white/90 p-10 text-center shadow-lg backdrop-blur-md">
                  <Route className="mx-auto h-8 w-8 text-[#111111]" />
                  <h1 className="text-lg font-black text-[#111111]">
                    {activeTab
                      ? `No Learning Path Published for "${activeTab.title}" Yet`
                      : 'No Learning Path Published Yet'}
                  </h1>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-neutral-500">
                    {activeTab
                      ? `Create and publish a learning path for "${activeTab.title}" in the Admin Learning Path Builder to view its nodes here.`
                      : 'Explore available courses or publish a sub-category learning path to start practicing.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    {activeTab?.subCategoryId && (
                      <Button
                        asChild
                        className="rounded-full bg-[#111111] px-5 text-xs font-bold text-white hover:bg-neutral-800"
                      >
                        <Link to={`/${uid}/exam/${activeTab.subCategoryId}`}>Open Course Exam</Link>
                      </Button>
                    )}
                    <Button
                      asChild
                      variant="outline"
                      className="rounded-full px-5 text-xs font-bold"
                    >
                      <Link to="/courses">Browse Courses</Link>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Floating Adventure Bottom Dock (Exact Image 2 MAP | EVENTS | SHOP Inspiration!) */}
          <div className="sticky bottom-3 z-20 mx-auto mb-3 flex w-fit max-w-[94%] items-center gap-1.5 rounded-full border border-white/80 bg-white/92 p-1.5 shadow-[0_12px_32px_rgba(17,24,39,0.2)] backdrop-blur-md">
            <button
              type="button"
              onClick={scrollToActiveNode}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 py-2 text-[11px] font-black text-white shadow-xs transition hover:brightness-105"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>MAP</span>
            </button>
            <Link
              to={`/${uid}/dashboard/streak`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F7] px-3.5 py-2 text-[11px] font-black text-[#111111] transition hover:bg-amber-100"
            >
              <CalendarDays className="h-3.5 w-3.5 text-amber-600" />
              <span>EVENTS</span>
            </Link>
            <Link
              to={`/${uid}/dashboard/shop`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F7] px-3.5 py-2 text-[11px] font-black text-[#111111] transition hover:bg-violet-100"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-violet-600" />
              <span>SHOP</span>
            </Link>
            <span className="hidden items-center gap-1 px-2 text-[10px] font-bold text-neutral-500 sm:inline-flex">
              <GripHorizontal className="h-3.5 w-3.5 text-pink-500" />
              Drag avatar to any unlocked pad
            </span>
          </div>
        </div>
      </div>

      {/* FLOATING DRAGGED AVATAR GHOST (Follows cursor smoothly anywhere on screen!) */}
      {draggingAvatar && avatarDragPos && (
        <div
          className="pointer-events-none fixed z-[999] -translate-x-1/2 -translate-y-1/2"
          style={{ left: avatarDragPos.x, top: avatarDragPos.y }}
        >
          <div className="relative flex h-14 w-14 -rotate-6 scale-110 items-center justify-center rounded-2xl border-[3px] border-white bg-gradient-to-br from-violet-600 via-pink-500 to-amber-400 text-base font-black text-white shadow-[0_20px_40px_rgba(236,72,153,0.55)]">
            <span>{avatarInitials}</span>
            <Sparkles className="absolute -top-2.5 -right-2.5 h-5 w-5 text-amber-300" />
          </div>
        </div>
      )}

      {/* RIGHT RAIL: Tactile Stats HUD, Pro Card, Leaderboards & Daily Quests (Zero Images) */}
      <div className="space-y-5 xl:col-span-4">
        {/* Game HUD Stats Pill Card */}
        <div className="sw-tactile-card flex items-center justify-between rounded-[24px] border border-black/[0.06] bg-white px-4 py-3.5 text-xs font-extrabold">
          <div className="flex items-center gap-1.5 text-[#111111]">
            <span className="rounded-full bg-[#111111] px-2 py-0.5 text-[10px] font-black text-white">
              JP
            </span>
            <span>
              {completedNodesCount}/{totalNodesAcrossView}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[#FF7A00]">
            <Flame className="h-4 w-4 fill-[#FF7A00]" />
            <span>{completedNodesCount > 0 ? Math.max(1, wallet.streak.currentStreak) : 0}</span>
          </div>
          <div className="flex items-center gap-1 text-sky-600">
            <Gem className="h-4 w-4 fill-sky-100" />
            <span>{activeXp}</span>
          </div>
          <div className="flex items-center gap-1 text-rose-500">
            <Heart className="h-4 w-4 fill-rose-500" />
            <span>{wallet.hasUnlimitedHearts ? '∞' : wallet.hearts}</span>
          </div>
        </div>

        {/* Knowmili Pro Iridescent Promo Card */}
        <div className="sw-assistant-card rounded-[26px] p-5 text-[#111111]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-full bg-[#111111] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
                KNOWMILI PRO
              </span>
              <h2 className="mt-2.5 text-lg font-black tracking-tight">Try Pro for free</h2>
              <p className="mt-1 text-xs font-medium leading-relaxed text-[#111111]/75">
                No ads, personalized practice, and unlimited SSW &amp; JLPT mock tests!
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-[#111111] shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <Button
            asChild
            className="mt-4 h-10 w-full rounded-full bg-[#111111] text-xs font-extrabold tracking-wider text-white shadow-sm hover:bg-neutral-800"
          >
            <Link to="/checkout?kind=knowmili&plan=PRO&billing=month">START MY FREE MONTH</Link>
          </Button>
        </div>

        {/* Leaderboards Status Card */}
        <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5">
          <h2 className="text-sm font-extrabold text-[#111111]">
            {lessonsLeftForLeaderboard === 0 ? 'Leaderboards Unlocked!' : 'Unlock Leaderboards!'}
          </h2>
          <div className="mt-3 flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                lessonsLeftForLeaderboard === 0
                  ? 'bg-amber-50 text-amber-500'
                  : 'bg-[#F4F4F7] text-neutral-400'
              }`}
            >
              {lessonsLeftForLeaderboard === 0 ? (
                <Trophy className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <p className="text-xs font-medium leading-relaxed text-neutral-500">
              {lessonsLeftForLeaderboard === 0
                ? 'You are now competing in this week’s Knowmili League!'
                : `Complete ${lessonsLeftForLeaderboard} more lesson(s) to start competing`}
            </p>
          </div>
        </div>

        <SkipExamOfferDialog
          open={Boolean(skipOffer)}
          stepTitle={skipOffer?.node.title ?? ''}
          passingScore={skipOffer?.node.skipNode?.passingScore ?? 60}
          onSkipExam={() => {
            if (!skipOffer) return;
            void navigate(
              `/${uid}/learning-path/skip/${encodeURIComponent(skipOffer.subCategoryId)}/${encodeURIComponent(skipOffer.node.id)}`,
            );
            setSkipOffer(null);
          }}
          onContinue={() => {
            skipOffer?.continueLesson();
            setSkipOffer(null);
          }}
        />

        {/* Daily Quests Card */}
        <div className="sw-tactile-card rounded-[24px] border border-black/[0.06] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#111111]">Daily Quests</h2>
            <Link
              to={`/${uid}/dashboard/progress`}
              className="rounded-full bg-[#F4F4F7] px-2.5 py-1 text-[10px] font-extrabold text-[#111111] hover:bg-black/10"
            >
              VIEW ALL
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            {dailyQuests.map((quest) => {
              const icon =
                quest.id === 'lessons' ? (
                  <Target className="h-5 w-5 shrink-0 text-emerald-500" />
                ) : quest.id === 'study' ? (
                  <Flame className="h-5 w-5 shrink-0 fill-[#FF7A00] text-[#FF7A00]" />
                ) : (
                  <Zap className="h-5 w-5 shrink-0 fill-amber-400 text-amber-500" />
                );
              const barColor =
                quest.id === 'lessons'
                  ? 'bg-emerald-500'
                  : quest.id === 'study'
                    ? 'bg-[#FF7A00]'
                    : 'bg-amber-400';
              return (
                <div key={quest.id} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F8F8FA]">
                    {icon}
                  </span>
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-bold text-[#111111]">
                      <span>{quest.title}</span>
                      <span className="text-neutral-500">
                        {quest.current} / {quest.target}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/[0.06]">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${quest.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
