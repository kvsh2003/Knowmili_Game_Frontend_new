import { useQuery } from '@tanstack/react-query';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import { readLocalCompletedCharIds } from '@/features/courses/alphabetLessonShared';
import {
  readLocalCompletedReading,
  type ReadingProgressRecord,
} from '@/features/courses/readingPracticeShared';
import {
  readLocalCompletedPathNodes,
  readPassedSkipNodeIds,
  resolveNodeContentType,
  type LearningPathNode,
  type LearningPathRecord,
  type LearningPathSkipProgress,
} from '@/features/learning-guide/learningPathShared';

type CourseAccess = {
  planId?: string;
  unlimitedCourses?: boolean;
  freeCourseId?: string | null;
  subscribedCourseIds?: string[];
};

type StartedCourse = {
  subCategoryId: string;
  completedLevelNumbers?: number[];
};

type AlphabetPractice = {
  id: string;
  courseId?: string;
  characters?: Array<{ id: string; subTopicId?: string }>;
};

type AlphabetProgress = {
  practiceId: string;
  completedCharacterIds?: string[];
};

export type EvaluatedPathNode = LearningPathNode & {
  completed: boolean;
  unlocked: boolean;
};

export type FreeCoursePathLock = {
  sequentialRequired: boolean;
  path: LearningPathRecord | null;
  nodes: EvaluatedPathNode[];
  nextNode: EvaluatedPathNode | null;
  guideUrl: string;
  isExamLevelUnlocked: (levelNumber: number) => boolean;
  isAlphabetUnlocked: (practiceId: string) => boolean;
  isTheoryUnlocked: (theoryId: string) => boolean;
  isReadingUnlocked: (readingId: string) => boolean;
};

function readCompletedExamLevels(userId: string, subCategoryId: string, started: StartedCourse[]) {
  const fromApi =
    started.find((course) => course.subCategoryId === subCategoryId)?.completedLevelNumbers ?? [];
  try {
    const raw =
      localStorage.getItem(`knowmili_completed_levels_${userId}_${subCategoryId}`) ??
      localStorage.getItem(`knowmili_completed_levels_${subCategoryId}`);
    const local = raw ? (JSON.parse(raw) as number[]) : [];
    return Array.from(new Set([...fromApi, ...local]));
  } catch {
    return fromApi;
  }
}

function nodeCompleted(
  node: LearningPathNode,
  subCategoryId: string,
  userId: string,
  started: StartedCourse[],
  alphabets: AlphabetPractice[],
  alphabetProgress: AlphabetProgress[],
  _readingProgress: ReadingProgressRecord[],
  completedLocalNodes: Set<string>,
  completedReading: { practiceIds: Set<string>; nodeIds: Set<string> },
  skippedNodeIds: Set<string>,
) {
  if (completedLocalNodes.has(node.id) || skippedNodeIds.has(node.id)) return true;
  const contentType = resolveNodeContentType(node);

  if (contentType === 'reading') {
    if (completedReading.nodeIds.has(node.id)) return true;
    return Boolean(
      node.readingPracticeId && completedReading.practiceIds.has(node.readingPracticeId),
    );
  }

  if (contentType === 'alphabet') {
    const practiceId = node.alphabetPracticeId || '';
    const practice = alphabets.find((item) => item.id === practiceId);
    if (!practice) return false;
    const apiDone =
      alphabetProgress.find((item) => item.practiceId === practiceId)?.completedCharacterIds ?? [];
    const done = new Set([...apiDone, ...readLocalCompletedCharIds(userId, practiceId)]);
    const required = node.alphabetSubTopicId
      ? (practice.characters ?? []).filter((item) => item.subTopicId === node.alphabetSubTopicId)
      : (practice.characters ?? []);
    return required.length > 0 && required.every((item) => done.has(item.id));
  }

  if (contentType === 'theory') {
    return (
      completedLocalNodes.has(node.id) ||
      (Boolean(node.theoryId) && completedLocalNodes.has(`theory:${node.theoryId}`))
    );
  }

  const examSub = node.examSubCategoryId || subCategoryId;
  return readCompletedExamLevels(userId, examSub, started).includes(node.levelNumber);
}

export async function loadFreeCoursePathLock(
  userId: string,
  subCategoryId: string,
): Promise<FreeCoursePathLock> {
  const empty: FreeCoursePathLock = {
    sequentialRequired: false,
    path: null,
    nodes: [],
    nextNode: null,
    guideUrl: `/${userId}/dashboard/guide?subCategoryId=${encodeURIComponent(subCategoryId)}`,
    isExamLevelUnlocked: () => true,
    isAlphabetUnlocked: () => true,
    isTheoryUnlocked: () => true,
    isReadingUnlocked: () => true,
  };
  if (!userId || !subCategoryId) return empty;

  const [
    accessRes,
    subRes,
    pathRes,
    courseRes,
    alphabetRes,
    alphabetProgressRes,
    readingProgressRes,
    skipRes,
  ] = await Promise.all([
    fetch(`${env.VITE_API_BASE_URL}/catalog/course-access?userId=${encodeURIComponent(userId)}`, {
      cache: 'no-store',
    }),
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/course-subscriptions?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' },
    ),
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/learning-paths?subCategoryIds=${encodeURIComponent(subCategoryId)}`,
      { cache: 'no-store' },
    ),
    fetch(`${env.VITE_API_BASE_URL}/catalog/user-courses?userId=${encodeURIComponent(userId)}`, {
      cache: 'no-store',
    }),
    fetch(`${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-practice`, { cache: 'no-store' }),
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/foundation/alphabet-progress?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' },
    ),
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/foundation/reading-progress?userId=${encodeURIComponent(userId)}`,
      { cache: 'no-store' },
    ),
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/learning-path-skips?userId=${encodeURIComponent(userId)}&subCategoryId=${encodeURIComponent(subCategoryId)}`,
      { cache: 'no-store' },
    ),
  ]);

  const access = accessRes.ok ? ((await accessRes.json()) as CourseAccess) : {};
  const subscriptions = subRes.ok
    ? (((await subRes.json()) as { items?: Array<{ subCategoryId?: string }> }).items ?? [])
    : [];
  const subscribed = new Set(
    [
      ...(access.subscribedCourseIds ?? []),
      ...subscriptions.map((item) => String(item.subCategoryId ?? '')),
    ].filter(Boolean),
  );
  const sequentialRequired =
    useAuthStore.getState().user?.role !== 'ADMIN' &&
    (access.planId ?? 'FREE') === 'FREE' &&
    !access.unlimitedCourses &&
    !subscribed.has(subCategoryId);

  const paths = pathRes.ok ? ((await pathRes.json()) as LearningPathRecord[]) : [];
  const path =
    paths.find(
      (item) =>
        item.subCategoryId === subCategoryId &&
        item.isTemplate !== true &&
        (item.nodes?.length ?? 0) > 0,
    ) ?? null;

  if (!sequentialRequired || !path) {
    return { ...empty, sequentialRequired, path };
  }

  const started = courseRes.ok ? ((await courseRes.json()) as StartedCourse[]) : [];
  const alphabets = alphabetRes.ok ? ((await alphabetRes.json()) as AlphabetPractice[]) : [];
  const alphabetProgress = alphabetProgressRes.ok
    ? ((await alphabetProgressRes.json()) as AlphabetProgress[])
    : [];
  const readingProgress = readingProgressRes.ok
    ? ((await readingProgressRes.json()) as ReadingProgressRecord[])
    : [];
  const skipProgress = skipRes.ok ? ((await skipRes.json()) as LearningPathSkipProgress[]) : [];
  const skippedNodeIds = readPassedSkipNodeIds(skipProgress);
  const completedLocalNodes = new Set(readLocalCompletedPathNodes(userId));
  const localReading = readLocalCompletedReading(userId);
  const completedReading = {
    practiceIds: new Set(localReading.readingPracticeIds),
    nodeIds: new Set(localReading.nodeIds),
  };
  for (const item of readingProgress) {
    if (item.readingPracticeId) completedReading.practiceIds.add(item.readingPracticeId);
    for (const nodeId of item.completedNodeIds ?? []) {
      if (nodeId) completedReading.nodeIds.add(nodeId);
    }
  }

  let previousDone = true;
  const nodes: EvaluatedPathNode[] = (path.nodes ?? []).map((node) => {
    const completed = nodeCompleted(
      node,
      subCategoryId,
      userId,
      started,
      alphabets,
      alphabetProgress,
      readingProgress,
      completedLocalNodes,
      completedReading,
      skippedNodeIds,
    );
    const unlocked = previousDone;
    if (!completed) previousDone = false;
    return { ...node, completed, unlocked };
  });
  const nextNode = nodes.find((node) => node.unlocked && !node.completed) ?? null;
  const pathComplete = nodes.length > 0 && nodes.every((node) => node.completed);

  return {
    sequentialRequired: true,
    path,
    nodes,
    nextNode,
    guideUrl: `/${userId}/dashboard/guide?subCategoryId=${encodeURIComponent(subCategoryId)}`,
    isExamLevelUnlocked: (levelNumber: number) => {
      const match = nodes.find(
        (node) =>
          resolveNodeContentType(node) === 'exam_level' &&
          node.levelNumber === levelNumber &&
          (node.examSubCategoryId || subCategoryId) === subCategoryId,
      );
      if (match) return match.unlocked || match.completed;
      return pathComplete;
    },
    isAlphabetUnlocked: (practiceId: string) => {
      const matches = nodes.filter(
        (node) =>
          resolveNodeContentType(node) === 'alphabet' && node.alphabetPracticeId === practiceId,
      );
      if (matches.length === 0) return true;
      return matches.some((node) => node.unlocked || node.completed);
    },
    isTheoryUnlocked: (theoryId: string) => {
      const matches = nodes.filter(
        (node) => resolveNodeContentType(node) === 'theory' && node.theoryId === theoryId,
      );
      if (matches.length === 0) return true;
      return matches.some((node) => node.unlocked || node.completed);
    },
    isReadingUnlocked: (readingId: string) => {
      const matches = nodes.filter(
        (node) =>
          resolveNodeContentType(node) === 'reading' && node.readingPracticeId === readingId,
      );
      if (matches.length === 0) return true;
      return matches.some((node) => node.unlocked || node.completed);
    },
  };
}

export function useFreeCoursePathLock(userId: string, subCategoryId: string) {
  return useQuery({
    queryKey: ['free-course-path-lock', userId, subCategoryId],
    enabled: Boolean(userId && subCategoryId),
    queryFn: () => loadFreeCoursePathLock(userId, subCategoryId),
  });
}

async function findPathCourseId(
  matcher: (node: LearningPathNode) => boolean,
  fallbackCourseId?: string,
) {
  if (fallbackCourseId) return fallbackCourseId;
  const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/learning-paths`, { cache: 'no-store' });
  if (!res.ok) return '';
  const paths = (await res.json()) as LearningPathRecord[];
  const match = paths.find((path) => (path.nodes ?? []).some(matcher));
  return match?.subCategoryId ?? '';
}

export function findPathCourseIdForAlphabet(practiceId: string, fallbackCourseId?: string) {
  return findPathCourseId((node) => node.alphabetPracticeId === practiceId, fallbackCourseId);
}

export function findPathCourseIdForTheory(theoryId: string, fallbackCourseId?: string) {
  return findPathCourseId((node) => node.theoryId === theoryId, fallbackCourseId);
}

export function findPathCourseIdForReading(readingId: string, fallbackCourseId?: string) {
  return findPathCourseId((node) => node.readingPracticeId === readingId, fallbackCourseId);
}

