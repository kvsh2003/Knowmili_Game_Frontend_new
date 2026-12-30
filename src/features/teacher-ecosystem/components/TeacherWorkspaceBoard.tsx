import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  GripVertical,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  RotateCcw,
} from 'lucide-react';

export type BoardColumnId = 'todo' | 'in_progress' | 'review' | 'completed';

export interface WorkspaceBoardItem {
  id: string;
  column: BoardColumnId;
  tags: Array<{ label: string; tone: 'blue' | 'green' | 'purple' | 'pink' | 'mint' | 'amber' }>;
  title: string;
  description: string;
  progress: number;
  attachmentsCount?: number;
  commentsCount?: number;
  avatars?: string[];
  extraCount?: number;
  to: string;
}

const COLUMNS: Array<{ id: BoardColumnId; label: string; dotColor: string }> = [
  { id: 'todo', label: 'To Do', dotColor: '#2DD4BF' },
  { id: 'in_progress', label: 'In Progress', dotColor: '#7C3AED' },
  { id: 'review', label: 'Review', dotColor: '#EC4899' },
  { id: 'completed', label: 'Completed', dotColor: '#3B82F6' },
];

const TAG_STYLES: Record<WorkspaceBoardItem['tags'][number]['tone'], string> = {
  blue: 'bg-[#DBEAFE] text-[#1D4ED8]',
  green: 'bg-[#DCFCE7] text-[#15803D]',
  purple: 'bg-[#EDE9FE] text-[#6D28D2]',
  pink: 'bg-[#FCE7F3] text-[#BE185D]',
  mint: 'bg-[#CCFBF1] text-[#0F766E]',
  amber: 'bg-[#FEF3C7] text-[#B45309]',
};

const AVATAR_COLORS = ['#111111', '#4D73FF', '#7C3AED', '#0F766E', '#DB2777'];

export function TeacherWorkspaceBoard({
  storageKey = 'knowmili_teacher_board_v1',
  initialItems,
  onCardMoved,
}: {
  storageKey?: string;
  initialItems: WorkspaceBoardItem[];
  onCardMoved?: (item: WorkspaceBoardItem, toColumn: BoardColumnId) => void;
}) {
  const navigate = useNavigate();
  const [columnOverrides, setColumnOverrides] = useState<Record<string, BoardColumnId>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as Record<string, BoardColumnId>) : {};
    } catch {
      return {};
    }
  });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<BoardColumnId | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(columnOverrides));
    } catch {
      // ignore storage errors
    }
  }, [columnOverrides, storageKey]);

  const items = useMemo(
    () =>
      initialItems.map((item) => ({
        ...item,
        column: columnOverrides[item.id] ?? item.column,
      })),
    [initialItems, columnOverrides],
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => i.tags.forEach((t) => set.add(t.label)));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      const matchesTag =
        selectedTag === 'ALL' || item.tags.some((t) => t.label === selectedTag);
      return matchesQ && matchesTag;
    });
  }, [items, searchQuery, selectedTag]);

  const handleDropToColumn = (targetCol: BoardColumnId) => {
    if (!draggingId) return;
    const moved = items.find((i) => i.id === draggingId);
    if (moved && moved.column !== targetCol) {
      setColumnOverrides((prev) => ({ ...prev, [draggingId]: targetCol }));
      onCardMoved?.(moved, targetCol);
    }
    setDraggingId(null);
    setDragOverCol(null);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--ts-mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--ts-my', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="space-y-4">
      {/* Compact Board Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter board cards..."
            className="h-9 w-52 rounded-full border border-black/8 bg-white px-4 text-xs font-medium text-[#111111] placeholder:text-neutral-400 focus:border-[#111111] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedTag('ALL')}
              className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                selectedTag === 'ALL'
                  ? 'bg-[#111111] text-white shadow-xs'
                  : 'bg-white text-neutral-600 hover:text-[#111111]'
              }`}
            >
              All ({items.length})
            </button>
            {allTags.slice(0, 5).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(tag)}
                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                  selectedTag === tag
                    ? 'bg-[#111111] text-white shadow-xs'
                    : 'bg-white text-neutral-600 hover:text-[#111111]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {Object.keys(columnOverrides).length > 0 && (
          <button
            type="button"
            onClick={() => setColumnOverrides({})}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-bold text-neutral-600 shadow-xs hover:text-[#111111]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Board Order
          </button>
        )}
      </div>

      {/* 4-Column Tactile Kanban Board (Exact Image 1 Structure) */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colItems = filteredItems.filter((i) => i.column === col.id);
          const isOver = dragOverCol === col.id;
          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverCol !== col.id) setDragOverCol(col.id);
              }}
              onDragLeave={() => {
                if (dragOverCol === col.id) setDragOverCol(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropToColumn(col.id);
              }}
              className={`ts-drop-column flex min-h-[260px] flex-col rounded-[24px] bg-[#E9EBF0]/65 p-3 dark:bg-white/[0.03] ${
                isOver ? 'ts-drop-column-over' : ''
              }`}
            >
              {/* Column Header */}
              <div className="mb-3 flex items-center justify-between px-2 pt-1">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: col.dotColor }}
                  />
                  <h3 className="text-xs font-extrabold text-[#111111] dark:text-white">
                    {col.label}
                  </h3>
                </div>
                <span className="text-xs font-bold text-neutral-500">{colItems.length}</span>
              </div>

              {/* Draggable Cards */}
              <div className="flex-1 space-y-3">
                {colItems.length === 0 ? (
                  <div className="flex h-36 flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-black/10 bg-white/40 px-4 text-center text-[11px] font-semibold text-neutral-400">
                    Drag any card here
                  </div>
                ) : (
                  colItems.map((card) => {
                    const isDragging = draggingId === card.id;
                    return (
                      <div
                        key={card.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggingId(card.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', card.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverCol(null);
                        }}
                        onMouseMove={handleCardMouseMove}
                        className={`ts-tactile-card ts-draggable-card group rounded-[20px] border border-black/[0.05] bg-white p-4 dark:border-white/10 dark:bg-[#1b1f27] ${
                          isDragging ? 'ts-card-dragging' : ''
                        }`}
                      >
                        {/* Top row: Pastel tags + Drag/More */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {card.tags.map((tag) => (
                              <span
                                key={tag.label}
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  TAG_STYLES[tag.tone]
                                }`}
                              >
                                {tag.label}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center gap-1 text-neutral-400">
                            <GripVertical className="h-3.5 w-3.5 opacity-40 transition group-hover:opacity-100" />
                            <button
                              type="button"
                              aria-label={`Open ${card.title}`}
                              onClick={() => void navigate(card.to)}
                              className="rounded-lg p-1 hover:bg-black/5 hover:text-[#111111]"
                            >
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Title & Description */}
                        <button
                          type="button"
                          onClick={() => void navigate(card.to)}
                          className="mt-3 block w-full text-left"
                        >
                          <h4 className="flex items-center justify-between gap-1 text-[14px] font-extrabold leading-snug text-[#111111] group-hover:text-black dark:text-white">
                            <span className="line-clamp-2">{card.title}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                          </h4>
                          <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                            {card.description}
                          </p>
                        </button>

                        {/* Thin Clean Black Progress Bar (Exact Image 1 Style) */}
                        <div className="mt-3.5">
                          <div className="flex items-center justify-between text-[10.5px] font-semibold text-neutral-500">
                            <span>Progress</span>
                            <span className="font-bold text-[#111111] dark:text-white">
                              {Math.min(100, Math.max(0, Math.round(card.progress)))}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/10">
                            <div
                              className="h-full rounded-full bg-[#111111] transition-all duration-500 dark:bg-white"
                              style={{
                                width: `${Math.min(100, Math.max(6, Math.round(card.progress)))}%`,
                              }}
                            />
                          </div>
                        </div>

                        {/* Footer: Stacked Avatars + Counters */}
                        <div className="mt-4 flex items-center justify-between">
                          <div className="flex items-center -space-x-1.5">
                            {(card.avatars ?? ['ST']).slice(0, 3).map((init, i) => (
                              <span
                                key={`${card.id}-av-${i}`}
                                className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[9px] font-extrabold text-white"
                                style={{
                                  backgroundColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
                                }}
                              >
                                {init}
                              </span>
                            ))}
                            {(card.extraCount ?? 0) > 0 && (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#111111] text-[9px] font-extrabold text-white">
                                +{card.extraCount}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2.5 text-[11px] font-semibold text-neutral-400">
                            {card.attachmentsCount !== undefined && (
                              <span className="inline-flex items-center gap-1">
                                <Paperclip className="h-3 w-3" />
                                {card.attachmentsCount}
                              </span>
                            )}
                            {card.commentsCount !== undefined && (
                              <span className="inline-flex items-center gap-1">
                                <MessageSquare className="h-3 w-3" />
                                {card.commentsCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
