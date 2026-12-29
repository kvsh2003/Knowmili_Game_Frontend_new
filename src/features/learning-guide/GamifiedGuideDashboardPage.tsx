import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Flame,
  Gem,
  Heart,
  Link2,
  Lock,
  Route,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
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
  GamePathNodeIcon,
  LearningPathNodeIcon,
  pathStepCompletionLabel,
  readLocalCompletedPathNodes,
  readPassedSkipNodeIds,
  resolveNodeContentType,
  skipNodeOffsetPx,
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

export function GamifiedGuideDashboardPage() {
  const { userId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const authUser = useAuthStore((s) => s.user);
  const isAdmin = authUser?.role === 'ADMIN';
  const uid = authUser?.id ?? userId ?? 'userID';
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
        const merged = Array.from(
          new Set([...(course.completedLevelNumbers ?? []), ...localDone]),
        );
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

    // Add standalone sub-categories that are not already part of a connected Course Category organizer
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

  // Select appropriate tab automatically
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
      // If requestedSubCategoryId belongs to an organized Course Category, open that connected path!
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

  // Build ordered stages: either multi-stage from Organizer or 1-stage for a standalone Sub-Category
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
          accentColor: matchedPath?.accentColor || '#58CC02',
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
          accentColor: matchedPath.accentColor || '#58CC02',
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
      const fromApi = startedCourses.find((c) => c.subCategoryId === subId)?.completedLevelNumbers ?? [];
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

  // Compute per-stage completion and unlock status across the connected sequence
  const evaluatedStages = useMemo(() => {
    const enforceLock = activeOrganizer ? activeOrganizer.enforceSequentialLock !== false : true;
    let allPreviousStagesDone = true;

    return activeStages.map((stage) => {
      const levelsSeparate = courseSubscriptionIds.includes(stage.subCategoryId);
      const stageUnlocked = isAdmin || levelsSeparate || !enforceLock || allPreviousStagesDone;
      const completedInStage = stage.nodes.filter((n) =>
        isPathNodeCompleted(n, stage.subCategoryId),
      ).length;
      const isStageDone =
        stage.nodes.length > 0 ? completedInStage >= stage.nodes.length : true;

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

  return (
    <div className="mx-auto grid max-w-[1440px] gap-6 xl:grid-cols-12">
      {/* Center Winding Level Path — Supports Full Connected Multi-Sub-Category Paths */}
      <div className="rounded-3xl bg-white p-5 shadow-md shadow-black/5 sm:p-8 xl:col-span-8">
        <div className="mx-auto max-w-xl">
          {guideTabs.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {guideTabs.map((tab) => {
                const isSelected = tab.key === selectedTabKey;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectTab(tab)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                      isSelected
                        ? 'text-white shadow-md shadow-black/5'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    style={
                      isSelected
                        ? { backgroundColor: tab.themeColor || '#000000' }
                        : undefined
                    }
                  >
                    {tab.kind === 'organizer' && <Link2 className="h-3.5 w-3.5" />}
                    <span>{tab.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {isLoading ? (
            <div className="rounded-2xl bg-slate-50 p-10 text-center text-xs font-bold text-slate-500">
              Loading learning path...
            </div>
          ) : evaluatedStages.length > 0 ? (
            <div className="space-y-5">
              {/* Master Connected Course Category Header (shown when viewing an organized multi-stage path) */}
              {activeOrganizer && (
                <div
                  className="space-y-3 rounded-2xl p-5 text-white shadow-md"
                  style={{ backgroundColor: activeOrganizer.themeColor || '#000000' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Link
                        to={`/${uid}/dashboard`}
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#ADFF2F] hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{activeOrganizer.categoryTitle || 'Connected Course Path'}</span>
                      </Link>
                      <h1 className="mt-1 text-lg font-extrabold sm:text-xl">
                        {activeOrganizer.title}
                      </h1>
                      {activeOrganizer.description && (
                        <p className="mt-1 text-xs text-white/80">{activeOrganizer.description}</p>
                      )}
                    </div>

                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold">
                      {completedNodesCount}/{totalNodesAcrossView} Steps
                    </span>
                  </div>

                  {/* Quick Stage Jump Pills showing the connected chain */}
                  {evaluatedStages.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-white/15 pt-3">
                      {evaluatedStages.map((st, sIdx) => (
                        <button
                          key={st.subCategoryId}
                          type="button"
                          onClick={() => {
                            const el = document.getElementById(`guide-stage-${st.subCategoryId}`);
                            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                            st.isStageDone
                              ? 'bg-[#58CC02] text-white'
                              : st.stageUnlocked
                                ? 'bg-[#ADFF2F] text-black'
                                : 'bg-white/15 text-white/75'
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

              {/* Continuous Connected Multi-Stage Winding Path */}
              <div className="flex flex-col items-center">
                {evaluatedStages.map((stage, stageIdx) => {
                  const nextStage = evaluatedStages[stageIdx + 1] ?? null;

                  return (
                    <div
                      key={stage.subCategoryId}
                      id={`guide-stage-${stage.subCategoryId}`}
                      className="flex w-full flex-col items-center"
                    >
                      {/* Stage Banner */}
                      <div
                        className={`flex w-full items-center justify-between gap-4 rounded-2xl p-4 text-white shadow-md transition ${
                          !stage.stageUnlocked ? 'opacity-75' : ''
                        }`}
                        style={{ backgroundColor: stage.themeColor || '#11183C' }}
                      >
                        <div>
                          {!activeOrganizer ? (
                            <Link
                              to={`/${uid}/dashboard`}
                              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white/80 hover:text-white"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                              <span>{stage.subCategoryTitle}</span>
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                              {!stage.stageUnlocked && <Lock className="h-2.5 w-2.5" />}
                              Stage {stageIdx + 1} of {evaluatedStages.length}
                            </span>
                          )}

                          <h2 className="mt-1 text-base font-extrabold sm:text-lg">
                            {activeOrganizer
                              ? stage.subCategoryTitle
                              : stage.path?.title || stage.subCategoryTitle}
                          </h2>
                          {stage.path?.description && (
                            <p className="mt-0.5 text-xs text-white/80">{stage.path.description}</p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="rounded-xl bg-black/25 px-2.5 py-1 text-xs font-extrabold">
                            {stage.completedInStage}/{stage.nodes.length}
                          </span>
                          {stage.stageUnlocked && (
                            <Link
                              to={`/${uid}/exam/${stage.subCategoryId}`}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white backdrop-blur-xs transition hover:bg-white/25"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>Exam</span>
                            </Link>
                          )}
                        </div>
                      </div>

                      {/* Stage Winding Nodes */}
                      {stage.nodes.length === 0 ? (
                        <div className="my-5 w-full rounded-2xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                          No path nodes configured for <strong>{stage.subCategoryTitle}</strong>{' '}
                          yet.
                        </div>
                      ) : (
                        <div className="relative flex flex-col items-center py-7">
                          {stage.nodes.map((node, idx) => {
                            const isCompleted = isPathNodeCompleted(node, stage.subCategoryId);
                            const prevNode = stage.nodes[idx - 1];
                            const prevDone =
                              idx === 0
                                ? true
                                : prevNode
                                  ? isPathNodeCompleted(prevNode, stage.subCategoryId)
                                  : true;
                            const levelsSeparate = courseSubscriptionIds.includes(stage.subCategoryId);
                            const isUnlocked = isAdmin || levelsSeparate || (stage.stageUnlocked && prevDone);
                            const isActive = isUnlocked && !isCompleted;
                            const nodeBg = node.nodeColor || stage.accentColor || '#58CC02';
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
                                      ? 'MERGED EXAM'
                                      : ct === 'game'
                                        ? 'INTERACTIVE GAME'
                                        : `EXAM LEVEL ${node.levelNumber}`;

                            return (
                              <div key={node.id} className="flex flex-col items-center">
                                {idx > 0 && (
                                  <div
                                    className={`my-1.5 h-6 w-1 rounded-full ${
                                      isUnlocked ? 'bg-[#58CC02]' : 'bg-slate-200'
                                    }`}
                                  />
                                )}

                                <div
                                  className="relative flex flex-col items-center gap-1.5"
                                  style={{ transform: `translateX(${node.offsetPx ?? 0}px)` }}
                                >
                                  {isActive && (
                                    <div className="mb-1 animate-bounce rounded-xl bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#000000] shadow-md shadow-black/10">
                                      {activeCalloutLabel}
                                    </div>
                                  )}

                                  <button
                                    type="button"
                                    disabled={!isUnlocked || isTargetMissing}
                                    onClick={handleNodeClick}
                                    aria-label={`Step ${idx + 1}: ${node.title}`}
                                    className={`relative flex h-16 w-16 items-center justify-center ${
                                      ct === 'game' ? 'rounded-2xl' : 'rounded-full'
                                    } text-white transition ${
                                      isActive
                                        ? 'ring-8 ring-[#ADFF2F] shadow-lg hover:brightness-105 active:translate-y-0.5'
                                        : isCompleted
                                          ? 'shadow-md hover:brightness-105 active:translate-y-0.5'
                                          : 'cursor-not-allowed opacity-60 shadow-sm'
                                    }`}
                                    style={ct === 'game' ? undefined : { backgroundColor: nodeBg }}
                                  >
                                    {ct === 'game' ? (
                                      <GamePathNodeIcon
                                        gameId={node.gameId}
                                        className="h-16 w-16"
                                      />
                                    ) : (
                                      <LearningPathNodeIcon
                                        nodeType={node.nodeType}
                                        nodeIcon={node.nodeIcon}
                                        className="h-6 w-6 text-white"
                                      />
                                    )}

                                    {isCompleted && (
                                      <span
                                        title="Completed"
                                        className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#58CC02] text-white ring-2 ring-white shadow"
                                      >
                                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                                      </span>
                                    )}

                                    {!isUnlocked && (
                                      <span
                                        title="Locked"
                                        className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-700 text-white ring-2 ring-white shadow"
                                      >
                                        <Lock className="h-3 w-3" />
                                      </span>
                                    )}
                                  </button>

                                  <span
                                    className={`text-xs font-extrabold ${
                                      !isUnlocked ? 'text-slate-400' : 'text-[#11183C]'
                                    }`}
                                  >
                                    {ct === 'exam_level'
                                      ? `L${node.levelNumber}: ${node.title}`
                                      : `Step ${idx + 1}: ${node.title}`}
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-400">
                                    {typeMetaLabel} · +{node.xp} XP
                                  </span>
                                  {pathStepCompletionLabel(isCompleted, skippedNodeIds.has(node.id)) && (
                                    <span className="text-[10px] font-extrabold text-[#2E7D1B]">
                                      {pathStepCompletionLabel(isCompleted, skippedNodeIds.has(node.id))}
                                    </span>
                                  )}
                                </div>

                                {node.skipNode?.paperId && (
                                  <div
                                    className="mt-3 flex flex-col items-center gap-1.5"
                                    style={{
                                      transform: `translateX(${node.skipNode.offsetPx ?? skipNodeOffsetPx(node.offsetPx ?? 0)}px)`,
                                    }}
                                  >
                                    <button
                                      type="button"
                                      disabled={!isUnlocked && !isCompleted}
                                      onClick={() =>
                                        navigate(
                                          `/${uid}/learning-path/skip/${encodeURIComponent(stage.subCategoryId)}/${encodeURIComponent(node.id)}`,
                                        )
                                      }
                                      aria-label={`Skip ${node.title}`}
                                      className={`relative flex h-14 w-14 items-center justify-center rounded-full text-white shadow-md transition ${
                                        isCompleted
                                          ? 'opacity-70'
                                          : isUnlocked
                                            ? 'ring-4 ring-[#F59E0B]/40 hover:brightness-105'
                                            : 'cursor-not-allowed opacity-60'
                                      }`}
                                      style={{ backgroundColor: node.skipNode.nodeColor || '#F59E0B' }}
                                    >
                                      <LearningPathNodeIcon
                                        nodeType="checkpoint"
                                        nodeIcon={node.skipNode.nodeIcon || 'target'}
                                        className="h-5 w-5 text-white"
                                      />
                                      {!isUnlocked && !isCompleted && (
                                        <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-white ring-2 ring-white">
                                          <Lock className="h-3 w-3" />
                                        </span>
                                      )}
                                    </button>
                                    <span className="text-[11px] font-extrabold text-[#11183C]">
                                      Skip: {node.skipNode.title || node.skipNode.paperTitle}
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-400">
                                      Pass {node.skipNode.passingScore}% to skip this step
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Continuous Bridge Connecting End of This Sub-Category to Start of Next Sub-Category */}
                      {nextStage && (
                        <div className="mb-2 flex w-full flex-col items-center">
                          <div
                            className={`h-7 w-1 rounded-full ${
                              stage.isStageDone ? 'bg-[#58CC02]' : 'bg-slate-200'
                            }`}
                          />
                          <div
                            className={`inline-flex items-center gap-2 rounded-full border-2 px-4 py-1.5 text-[11px] font-extrabold shadow-xs ${
                              stage.isStageDone
                                ? 'border-[#58CC02] bg-[#F6FDE8] text-[#2E7D1B]'
                                : 'border-slate-200 bg-slate-50 text-slate-500'
                            }`}
                          >
                            {stage.isStageDone ? (
                              <>
                                <Check className="h-3.5 w-3.5 stroke-[3] text-[#58CC02]" />
                                <span>
                                  {stage.subCategoryTitle} Complete &rarr; Next:{' '}
                                  <strong>{nextStage.subCategoryTitle}</strong>
                                </span>
                              </>
                            ) : (
                              <>
                                <Link2 className="h-3.5 w-3.5 text-slate-400" />
                                <span>
                                  Finish {stage.subCategoryTitle} &rarr; Unlocks{' '}
                                  <strong>{nextStage.subCategoryTitle}</strong>
                                </span>
                              </>
                            )}
                          </div>
                          <div
                            className={`h-7 w-1 rounded-full ${
                              stage.isStageDone ? 'bg-[#58CC02]' : 'bg-slate-200'
                            }`}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-50 p-10 text-center space-y-3">
              <Route className="mx-auto h-8 w-8 text-[#000000]" />
              <h1 className="text-lg font-extrabold text-[#11183C]">
                {activeTab
                  ? `No Learning Path Published for "${activeTab.title}" Yet`
                  : 'No Learning Path Published Yet'}
              </h1>
              <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-500">
                {activeTab
                  ? `Create and publish a learning path for "${activeTab.title}" in the Admin Learning Path Builder to view its nodes here.`
                  : 'Explore available courses or publish a sub-category learning path to start practicing.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {activeTab?.subCategoryId && (
                  <Button
                    asChild
                    className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-neutral-800"
                  >
                    <Link to={`/${uid}/exam/${activeTab.subCategoryId}`}>Open Course Exam</Link>
                  </Button>
                )}
                <Button asChild variant="outline" className="rounded-xl text-xs font-bold">
                  <Link to="/courses">Browse Courses</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Rail: Stats, Pro Card, Leaderboards & Daily Quests (Zero Images) */}
      <div className="space-y-5 xl:col-span-4">
        <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-xs font-extrabold shadow-md shadow-black/5">
          <div className="flex items-center gap-1.5 text-[#11183C]">
            <span className="rounded bg-[#0B5FFF] px-1.5 py-0.5 text-[10px] text-white">JP</span>
            <span>
              {completedNodesCount}/{totalNodesAcrossView}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[#FF7A00]">
            <Flame className="h-4 w-4 fill-[#FF7A00]" />
            <span>{completedNodesCount > 0 ? 1 : 0}</span>
          </div>
          <div className="flex items-center gap-1 text-[#0B5FFF]">
            <Gem className="h-4 w-4 fill-[#0B5FFF]/20" />
            <span>{activeXp}</span>
          </div>
          <div className="flex items-center gap-1 text-[#EA596F]">
            <Heart className="h-4 w-4 fill-[#EA596F]" />
            <span>5</span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-md shadow-black/5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-md bg-gradient-to-r from-[#000000] to-[#0B5FFF] px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white">
                KNOWMILI PRO
              </span>
              <h2 className="mt-2 text-base font-extrabold text-[#11183C]">Try Pro for free</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                No ads, personalized practice, and unlimited SSW &amp; JLPT mock tests!
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F6FDE8] text-[#000000]">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <Button
            asChild
            className="mt-4 h-10 w-full rounded-xl bg-[#4F46E5] text-xs font-extrabold tracking-wider text-white hover:bg-[#4338CA]"
          >
            <Link to="/checkout?kind=knowmili&plan=PRO&billing=month">START MY FREE MONTH</Link>
          </Button>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-md shadow-black/5">
          <h2 className="text-sm font-extrabold text-[#11183C]">
            {lessonsLeftForLeaderboard === 0 ? 'Leaderboards Unlocked!' : 'Unlock Leaderboards!'}
          </h2>
          <div className="mt-3 flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                lessonsLeftForLeaderboard === 0
                  ? 'bg-amber-50 text-[#FFBD45]'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              {lessonsLeftForLeaderboard === 0 ? (
                <Trophy className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-500">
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

        <div className="rounded-2xl bg-white p-5 shadow-md shadow-black/5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#11183C]">Daily Quests</h2>
            <Link
              to={`/${uid}/dashboard/progress`}
              className="text-[11px] font-extrabold text-[#0B5FFF]"
            >
              VIEW ALL
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            {dailyQuests.map((quest) => {
              const icon =
                quest.id === 'lessons' ? (
                  <Target className="h-5 w-5 shrink-0 text-[#63BF47]" />
                ) : quest.id === 'study' ? (
                  <Flame className="h-5 w-5 shrink-0 fill-[#FF7A00] text-[#FF7A00]" />
                ) : (
                  <Zap className="h-5 w-5 shrink-0 fill-[#FFBD45] text-[#FFBD45]" />
                );
              const barColor =
                quest.id === 'lessons'
                  ? 'bg-[#63BF47]'
                  : quest.id === 'study'
                    ? 'bg-[#FF7A00]'
                    : 'bg-[#FFBD45]';
              return (
                <div key={quest.id} className="flex items-center gap-3">
                  {icon}
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{quest.title}</span>
                      <span className="text-slate-500">
                        {quest.current} / {quest.target}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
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
