import { useEffect, useMemo, useState } from 'react';
import { env } from '@/config/env';
import {
  readPassedSkipNodeIds,
  resolveNodeContentType,
  skipExamOfferStorageKey,
  type LearningPathNode,
  type LearningPathRecord,
  type LearningPathSkipProgress,
} from '@/features/learning-guide/learningPathShared';

interface UseSkipExamOfferOptions {
  userId: string;
  subCategoryId: string;
  nodeId?: string;
  levelNumber?: number;
  alphabetPracticeId?: string;
  theoryId?: string;
  readingPracticeId?: string;
  alreadyCompleted?: boolean;
  enabled?: boolean;
}

function matchNode(
  nodes: LearningPathNode[],
  options: UseSkipExamOfferOptions,
): LearningPathNode | null {
  if (options.nodeId) {
    return nodes.find((node) => node.id === options.nodeId) ?? null;
  }
  if (options.levelNumber) {
    return (
      nodes.find(
        (node) =>
          resolveNodeContentType(node) === 'exam_level' &&
          node.levelNumber === options.levelNumber &&
          (node.examSubCategoryId || options.subCategoryId) === options.subCategoryId,
      ) ?? null
    );
  }
  if (options.alphabetPracticeId) {
    return (
      nodes.find(
        (node) =>
          resolveNodeContentType(node) === 'alphabet' &&
          node.alphabetPracticeId === options.alphabetPracticeId,
      ) ?? null
    );
  }
  if (options.theoryId) {
    return (
      nodes.find(
        (node) => resolveNodeContentType(node) === 'theory' && node.theoryId === options.theoryId,
      ) ?? null
    );
  }
  if (options.readingPracticeId) {
    return (
      nodes.find(
        (node) =>
          resolveNodeContentType(node) === 'reading' &&
          node.readingPracticeId === options.readingPracticeId,
      ) ?? null
    );
  }
  return nodes.find((node) => node.skipNode?.paperId) ?? null;
}

export function useSkipExamOffer(options: UseSkipExamOfferOptions) {
  const enabled = options.enabled !== false && Boolean(options.userId && options.subCategoryId);
  const [path, setPath] = useState<LearningPathRecord | null>(null);
  const [skips, setSkips] = useState<LearningPathSkipProgress[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(!enabled);

  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const [pathRes, skipRes] = await Promise.all([
          fetch(
            `${env.VITE_API_BASE_URL}/catalog/learning-paths?subCategoryIds=${encodeURIComponent(options.subCategoryId)}`,
            { cache: 'no-store' },
          ),
          fetch(
            `${env.VITE_API_BASE_URL}/catalog/learning-path-skips?userId=${encodeURIComponent(options.userId)}&subCategoryId=${encodeURIComponent(options.subCategoryId)}`,
            { cache: 'no-store' },
          ),
        ]);
        const paths = pathRes.ok ? ((await pathRes.json()) as LearningPathRecord[]) : [];
        const nextPath = paths.find((item) => item.subCategoryId === options.subCategoryId) ?? null;
        const nextSkips = skipRes.ok ? ((await skipRes.json()) as LearningPathSkipProgress[]) : [];
        if (!cancelled) {
          setPath(nextPath);
          setSkips(nextSkips);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [enabled, options.subCategoryId, options.userId]);

  const node = useMemo(
    () => (path ? matchNode(path.nodes ?? [], options) : null),
    [
      options.alphabetPracticeId,
      options.levelNumber,
      options.nodeId,
      options.readingPracticeId,
      options.subCategoryId,
      options.theoryId,
      path,
    ],
  );
  const skipped = Boolean(node && readPassedSkipNodeIds(skips).has(node.id));
  const canOffer = Boolean(
    enabled &&
      ready &&
      node?.skipNode?.paperId &&
      !skipped &&
      !options.alreadyCompleted,
  );

  useEffect(() => {
    if (!canOffer || !node) {
      setOpen(false);
      return;
    }
    try {
      if (sessionStorage.getItem(skipExamOfferStorageKey(options.userId, node.id)) === 'continue') {
        setOpen(false);
        return;
      }
    } catch {
      // ignore storage errors
    }
    setOpen(true);
  }, [canOffer, node, options.userId]);

  const continueLesson = () => {
    if (node) {
      try {
        sessionStorage.setItem(skipExamOfferStorageKey(options.userId, node.id), 'continue');
      } catch {
        // ignore storage errors
      }
    }
    setOpen(false);
  };

  return {
    ready,
    open: open && canOffer,
    node,
    skipNode: node?.skipNode ?? null,
    skipped,
    skips,
    path,
    continueLesson,
    close: () => setOpen(false),
  };
}

export async function findCurrentSkipOffer(userId: string, subCategoryId: string) {
  const [pathRes, skipRes] = await Promise.all([
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/learning-paths?subCategoryIds=${encodeURIComponent(subCategoryId)}`,
      { cache: 'no-store' },
    ),
    fetch(
      `${env.VITE_API_BASE_URL}/catalog/learning-path-skips?userId=${encodeURIComponent(userId)}&subCategoryId=${encodeURIComponent(subCategoryId)}`,
      { cache: 'no-store' },
    ),
  ]);
  const paths = pathRes.ok ? ((await pathRes.json()) as LearningPathRecord[]) : [];
  const path = paths.find((item) => item.subCategoryId === subCategoryId) ?? null;
  const skips = skipRes.ok ? ((await skipRes.json()) as LearningPathSkipProgress[]) : [];
  const passed = readPassedSkipNodeIds(skips);
  const node =
    (path?.nodes ?? []).find((item) => item.skipNode?.paperId && !passed.has(item.id)) ?? null;
  return { path, node, skipNode: node?.skipNode ?? null };
}
