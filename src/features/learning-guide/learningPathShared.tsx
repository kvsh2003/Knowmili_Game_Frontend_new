import { Star } from 'lucide-react';
import {
  ALL_NODE_ICON_OPTIONS,
  PRIMARY_NODE_ICON_OPTIONS,
  type LearningPathNodeIconOption,
} from '@/features/learning-guide/learningPathNodeIcons';

export type LearningPathNodeType =
  | 'lesson'
  | 'alphabet'
  | 'reading'
  | 'theory'
  | 'listening'
  | 'kanji'
  | 'practice'
  | 'checkpoint';

export type LearningPathContentType = 'exam_level' | 'alphabet' | 'reading' | 'theory' | 'merged_exam' | 'game';

export interface LearningPathSkipNode {
  id: string;
  title: string;
  paperId: string;
  paperTitle: string;
  examKind?: string;
  paperType?: string;
  passingScore: number;
  durationMinutes: number;
  xp: number;
  nodeColor: string;
  nodeIcon?: string;
  offsetPx: number;
}

export interface LearningPathNode {
  id: string;
  levelNumber: number;
  title: string;
  contentType?: LearningPathContentType;
  nodeType: LearningPathNodeType;
  nodeIcon?: string;
  examSubCategoryId?: string;
  examSubCategoryTitle?: string;
  examLevelId?: string;
  alphabetPracticeId?: string;
  alphabetPracticeTitle?: string;
  alphabetSubTopicId?: string;
  alphabetSubTopicTitle?: string;
  readingPracticeId?: string;
  readingPracticeTitle?: string;
  theoryId?: string;
  theoryTitle?: string;
  mergedExamId?: string;
  mergedExamTitle?: string;
  gameId?: string;
  gameTitle?: string;
  xp: number;
  nodeColor: string;
  offsetPx: number;
  skipNode?: LearningPathSkipNode | null;
}

export interface LearningPathSkipProgress {
  userId: string;
  subCategoryId: string;
  nodeId: string;
  paperId: string;
  scorePercent: number;
  passed: boolean;
  completedBy?: 'skip_exam' | 'level';
  contentType?: string;
  levelNumber?: number;
  nodeTitle?: string;
  updatedAt?: string;
}

export interface LearningPathRecord {
  id: string;
  title: string;
  description?: string;
  categoryId?: string;
  categoryTitle?: string;
  subCategoryId?: string;
  subCategoryTitle?: string;
  themeColor: string;
  accentColor: string;
  nodes: LearningPathNode[];
  isTemplate?: boolean;
  status: string;
  updatedAt?: string;
}

export interface PublishedSubCategoryOption {
  id: string;
  title: string;
  categoryId: string;
  categoryTitle: string;
  targetRoute?: string;
}

export interface LearningPathOrganizerRecord {
  id: string;
  categoryId: string;
  categoryTitle: string;
  title: string;
  description?: string;
  themeColor: string;
  connectedSubCategoryIds: string[];
  enforceSequentialLock: boolean;
  status: string;
  updatedAt?: string;
}

export const COLOR_PRESETS = [
  '#000000',
  '#58CC02',
  '#0B5FFF',
  '#EA596F',
  '#F59E0B',
  '#FF7A00',
] as const;

export const OFFSET_PRESETS = [
  { label: 'Center', value: 0 },
  { label: 'Left', value: -44 },
  { label: 'Far Left', value: -72 },
  { label: 'Right', value: 44 },
  { label: 'Far Right', value: 72 },
] as const;

export const NODE_CONTENT_TYPE_OPTIONS: ReadonlyArray<{
  value: LearningPathContentType;
  label: string;
  defaultNodeType: LearningPathNodeType;
}> = [
  { value: 'exam_level', label: 'Exam Level', defaultNodeType: 'lesson' },
  { value: 'alphabet', label: 'Alphabet Practice', defaultNodeType: 'alphabet' },
  { value: 'reading', label: 'Reading Practice (Voice)', defaultNodeType: 'reading' },
  { value: 'theory', label: 'Theory Lesson', defaultNodeType: 'theory' },
  { value: 'merged_exam', label: 'Merged Exam', defaultNodeType: 'checkpoint' },
  { value: 'game', label: 'Interactive Game', defaultNodeType: 'practice' },
];

export function resolveNodeContentType(
  node: Pick<
    LearningPathNode,
    | 'contentType'
    | 'nodeType'
    | 'alphabetPracticeId'
    | 'readingPracticeId'
    | 'theoryId'
    | 'mergedExamId'
    | 'gameId'
  >,
): LearningPathContentType {
  if (node.contentType === 'game' || node.gameId) {
    return 'game';
  }
  if (node.contentType === 'merged_exam' || node.mergedExamId) {
    return 'merged_exam';
  }
  if (
    node.contentType === 'exam_level' ||
    node.contentType === 'alphabet' ||
    node.contentType === 'reading' ||
    node.contentType === 'theory'
  ) {
    return node.contentType;
  }
  if (node.readingPracticeId || node.nodeType === 'reading') return 'reading';
  if (node.alphabetPracticeId || node.nodeType === 'alphabet') return 'alphabet';
  if (node.theoryId) return 'theory';
  return 'exam_level';
}

export const NODE_TYPE_OPTIONS: Array<{ value: LearningPathNodeType; label: string }> = [
  { value: 'lesson', label: 'Lesson / Exam' },
  { value: 'alphabet', label: 'Alphabet Practice' },
  { value: 'reading', label: 'Reading Practice (Voice)' },
  { value: 'theory', label: 'Theory' },
  { value: 'listening', label: 'Listening' },
  { value: 'kanji', label: 'Kanji' },
  { value: 'practice', label: 'Practice' },
  { value: 'checkpoint', label: 'Checkpoint' },
];

export const DEFAULT_ICON_BY_NODE_TYPE: Record<LearningPathNodeType, string> = {
  lesson: 'star',
  alphabet: 'alphabet',
  reading: 'mic',
  theory: 'book',
  listening: 'headphones',
  kanji: 'kanji',
  practice: 'dumbbell',
  checkpoint: 'trophy',
};

export const NODE_ICON_OPTIONS: ReadonlyArray<LearningPathNodeIconOption> = PRIMARY_NODE_ICON_OPTIONS;

export function resolveNodeIconKey(nodeType: LearningPathNodeType, nodeIcon?: string): string {
  if (nodeIcon && ALL_NODE_ICON_OPTIONS.some((opt) => opt.key === nodeIcon)) {
    return nodeIcon;
  }
  return DEFAULT_ICON_BY_NODE_TYPE[nodeType] ?? 'star';
}

export function LearningPathNodeIcon({
  nodeType,
  nodeIcon,
  className = 'h-6 w-6 text-white',
}: {
  nodeType: LearningPathNodeType;
  nodeIcon?: string;
  className?: string;
}) {
  const resolvedKey = resolveNodeIconKey(nodeType, nodeIcon);
  const matched = ALL_NODE_ICON_OPTIONS.find((opt) => opt.key === resolvedKey);

  if (matched?.glyph) {
    return <span className="text-xl font-extrabold leading-none text-current">{matched.glyph}</span>;
  }

  const IconComponent = matched?.Icon ?? Star;
  const fillClass = resolvedKey === 'star' ? 'fill-current' : '';
  return <IconComponent className={`${className} ${fillClass}`.trim()} />;
}

import { useComingSoonGames, useGameIcons } from '@/features/admin-game-studio/gameIconStorage';

export function GamePathNodeIcon({
  gameId,
  className = 'h-16 w-16',
}: {
  gameId?: string;
  className?: string;
}) {
  const customIcons = useGameIcons();
  const comingSoonMap = useComingSoonGames();
  const customSrc = gameId ? customIcons[gameId] : undefined;
  const isComingSoon = Boolean(gameId && comingSoonMap[gameId]);
  const isKatakana = gameId === 'KATAKANA';
  const isKanjiFalling = gameId === 'KANJI_FALLING';
  const isSpaceShooter = gameId === 'SPACE_SHOOTER';
  const isTrafficRacer = gameId === 'TRAFFIC_RACER';
  const isNinjaQuest = gameId === 'NINJA_QUEST';

  if (customSrc) {
    return (
      <div className={`relative overflow-hidden rounded-2xl shadow-md ${className}`}>
        <img src={customSrc} alt={gameId || 'Game'} className="h-full w-full object-cover" />
        {isComingSoon && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65">
            <span className="rounded bg-amber-400 px-1 py-0.5 text-[8px] font-black text-slate-950">
              SOON
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-2xl shadow-md ${
        isNinjaQuest
          ? 'bg-gradient-to-br from-emerald-700 via-teal-700 to-rose-600'
          : isTrafficRacer
          ? 'bg-gradient-to-br from-emerald-500 via-green-600 to-lime-500'
          : isSpaceShooter
            ? 'bg-gradient-to-br from-indigo-600 via-purple-600 to-cyan-500'
            : isKanjiFalling
              ? 'bg-gradient-to-br from-rose-500 via-red-500 to-amber-500'
              : isKatakana
                ? 'bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600'
                : 'bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600'
      } ${className}`}
    >
      <span className="text-2xl font-black leading-none text-white drop-shadow-sm">
        {isNinjaQuest
          ? '🥷'
          : isTrafficRacer
          ? '🏎️'
          : isSpaceShooter
            ? '🚀'
            : isKanjiFalling
              ? '漢'
              : isKatakana
                ? 'ア'
                : 'あ'}
      </span>
      <span className="absolute right-1 bottom-1 text-[10px] leading-none drop-shadow">
        {isNinjaQuest ? '🌺' : isTrafficRacer ? '🏁' : isSpaceShooter ? '⚡' : '🌸'}
      </span>
    </div>
  );
}

const LEARNING_PATH_SYNC_CHANNEL = 'knowmili-learning-paths-sync';
const LEARNING_PATH_SYNC_STORAGE_KEY = 'knowmili_learning_paths_updated_at';
const LEARNING_PATH_CUSTOM_EVENT = 'knowmili:learning-paths-updated';

export function broadcastLearningPathUpdate(subCategoryId?: string): void {
  const payload = { subCategoryId: subCategoryId ?? '', updatedAt: Date.now() };
  try {
    localStorage.setItem(LEARNING_PATH_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota / test env errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(LEARNING_PATH_SYNC_CHANNEL);
      channel.postMessage(payload);
      channel.close();
    }
  } catch {
    // ignore BroadcastChannel unsupported environments
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LEARNING_PATH_CUSTOM_EVENT, { detail: payload }));
  }
}

export function subscribeLearningPathUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(LEARNING_PATH_SYNC_CHANNEL);
      channel.onmessage = () => onUpdate();
    }
  } catch {
    channel = null;
  }

  const handleStorage = (e: StorageEvent) => {
    if (e.key === LEARNING_PATH_SYNC_STORAGE_KEY) {
      onUpdate();
    }
  };
  const handleCustom = () => onUpdate();
  const handleFocus = () => onUpdate();
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') {
      onUpdate();
    }
  };

  window.addEventListener('storage', handleStorage);
  window.addEventListener(LEARNING_PATH_CUSTOM_EVENT, handleCustom);
  window.addEventListener('focus', handleFocus);
  document.addEventListener('visibilitychange', handleVisibility);

  return () => {
    if (channel) {
      channel.close();
    }
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('LEARNING_PATH_CUSTOM_EVENT', handleCustom);
    window.removeEventListener(LEARNING_PATH_CUSTOM_EVENT, handleCustom);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('visibilitychange', handleVisibility);
  };
}

const LOCAL_COMPLETED_PATH_NODES_PREFIX = 'knowmili_completed_path_nodes_';

export function readLocalCompletedPathNodes(userId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_COMPLETED_PATH_NODES_PREFIX}${userId || 'guest'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function skipNodeOffsetPx(nodeOffsetPx: number): number {
  return nodeOffsetPx > 0 ? -72 : 72;
}

export function readPassedSkipNodeIds(
  skips: Array<{ nodeId?: string; passed?: boolean }>,
): Set<string> {
  return new Set(
    skips.filter((item) => item.passed && item.nodeId).map((item) => String(item.nodeId)),
  );
}

export function pathStepCompletionLabel(completed: boolean, skipped: boolean): string | null {
  if (!completed) return null;
  return skipped ? 'Done by skip exam' : 'Done by completing the level';
}

export function skipExamOfferStorageKey(userId: string, nodeId: string): string {
  return `knowmili_skip_offer_${userId || 'guest'}_${nodeId}`;
}

export function markLocalPathNodeCompleted(
  userId: string,
  nodeId: string,
  subCategoryId?: string,
): void {
  if (typeof window === 'undefined' || !nodeId) return;
  try {
    const prev = readLocalCompletedPathNodes(userId);
    const next = Array.from(new Set([...prev, nodeId]));
    localStorage.setItem(
      `${LOCAL_COMPLETED_PATH_NODES_PREFIX}${userId || 'guest'}`,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage errors
  }
  broadcastLearningPathUpdate(subCategoryId);
}
