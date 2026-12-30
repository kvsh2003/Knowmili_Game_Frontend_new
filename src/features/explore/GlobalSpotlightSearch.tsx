import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  CornerDownLeft,
  Gamepad2,
  Globe2,
  GraduationCap,
  GripHorizontal,
  Languages,
  Layers,
  PenTool,
  Route,
  ShoppingBag,
  Sparkles,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import {
  searchGlobalItems,
  useGlobalSearchIndex,
  type GlobalSearchItem,
  type SearchItemCategory,
} from './globalSearchIndex';
import './spotlightSearch.css';

interface GlobalSpotlightSearchProps {
  open: boolean;
  onClose: () => void;
}

const SPOTLIGHT_CATEGORIES: Array<{
  id: SearchItemCategory;
  label: string;
  shortcut: string;
  Icon: typeof GraduationCap;
}> = [
  { id: 'courses', label: 'Courses & Tracks', shortcut: '⌘1', Icon: GraduationCap },
  { id: 'study', label: 'Theory & Banks', shortcut: '⌘2', Icon: BookOpen },
  { id: 'actions', label: 'Actions & Pages', shortcut: '⌘3', Icon: Layers },
  { id: 'people', label: 'Teachers & Countries', shortcut: '⌘4', Icon: Globe2 },
];

const ORB_DOTS = [
  { angle: 0, size: 7.5, delay: '0s' },
  { angle: 45, size: 6.5, delay: '0.12s' },
  { angle: 90, size: 5.5, delay: '0.24s' },
  { angle: 135, size: 4.5, delay: '0.36s' },
  { angle: 180, size: 3.8, delay: '0.48s' },
  { angle: 225, size: 3.2, delay: '0.60s' },
  { angle: 270, size: 4.2, delay: '0.72s' },
  { angle: 315, size: 5.8, delay: '0.84s' },
];

function ItemIcon({ type }: { type: GlobalSearchItem['iconType'] }) {
  const cls = 'h-4 w-4 shrink-0 text-white/90';
  switch (type) {
    case 'course':
      return <GraduationCap className={cls} />;
    case 'category':
      return <Compass className={cls} />;
    case 'track':
      return <Gamepad2 className={cls} />;
    case 'theory':
      return <BookOpen className={cls} />;
    case 'alphabet':
      return <Sparkles className={cls} />;
    case 'reading':
      return <Volume2 className={cls} />;
    case 'vocab':
      return <Languages className={cls} />;
    case 'kanji':
      return <PenTool className={cls} />;
    case 'path':
      return <Route className={cls} />;
    case 'teacher':
      return <Users className={cls} />;
    case 'country':
      return <Globe2 className={cls} />;
    case 'shop':
      return <ShoppingBag className={cls} />;
    default:
      return <Layers className={cls} />;
  }
}

function LookingIntoItLoader({ label = 'Looking into it' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-8">
      <div className="spotlight-glass-pill inline-flex items-center gap-4 rounded-full px-6 py-3.5">
        <div className="spotlight-orb-spinner relative h-8 w-8 shrink-0">
          {ORB_DOTS.map((dot, i) => {
            const rad = (dot.angle * Math.PI) / 180;
            const r = 11.5;
            const x = 16 + Math.cos(rad) * r;
            const y = 16 + Math.sin(rad) * r;
            return (
              <span
                key={i}
                className="spotlight-orb-dot absolute rounded-full bg-white"
                style={{
                  width: dot.size,
                  height: dot.size,
                  left: x - dot.size / 2,
                  top: y - dot.size / 2,
                  animationDelay: dot.delay,
                }}
              />
            );
          })}
        </div>
        <span className="spotlight-looking-text text-[18px] font-medium tracking-[-0.01em]">
          {label}
        </span>
      </div>
    </div>
  );
}

export function GlobalSpotlightSearch({ open, onClose }: GlobalSpotlightSearchProps) {
  if (!open) return null;
  return <GlobalSpotlightSearchDialog onClose={onClose} />;
}

function GlobalSpotlightSearchDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearchingEffect, setIsSearchingEffect] = useState(false);
  const [activeCategory, setActiveCategory] = useState<SearchItemCategory | 'all'>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Drag-anywhere window position state
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingWindow, setIsDraggingWindow] = useState(false);
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  const { items, isLoading } = useGlobalSearchIndex(user?.id, true);

  // Intentional smooth "Looking into it" search animation on typing/filtering
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed && activeCategory === 'all') {
      setDebouncedQuery('');
      setIsSearchingEffect(false);
      return;
    }

    setIsSearchingEffect(true);
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
      setIsSearchingEffect(false);
    }, 520);

    return () => window.clearTimeout(timer);
  }, [query, activeCategory]);

  const results = useMemo(() => {
    const matched = searchGlobalItems(items, debouncedQuery, activeCategory);
    return matched.slice(0, 18);
  }, [items, debouncedQuery, activeCategory]);

  const showQuickDirectory = !query.trim() && activeCategory === 'all';
  const showLookingLoader = isSearchingEffect || (isLoading && Boolean(query.trim()));

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    setSelectedIndex(0);
  }, [debouncedQuery, activeCategory]);

  // Global drag-anywhere listeners
  useEffect(() => {
    if (!isDraggingWindow) return;

    const handlePointerMove = (e: PointerEvent) => {
      const origin = dragOriginRef.current;
      if (!origin) return;
      const nextX = origin.baseX + (e.clientX - origin.startX);
      const nextY = origin.baseY + (e.clientY - origin.startY);
      const maxX = Math.max(120, window.innerWidth * 0.45);
      const maxYDown = Math.max(120, window.innerHeight * 0.65);
      const maxYUp = -Math.max(40, window.innerHeight * 0.08);
      setDragOffset({
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(maxYUp, Math.min(maxYDown, nextY)),
      });
    };

    const handlePointerUp = () => {
      setIsDraggingWindow(false);
      dragOriginRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDraggingWindow]);

  const startWindowDrag = (e: React.PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, button, a')) return;
    e.preventDefault();
    setIsDraggingWindow(true);
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseX: dragOffset.x,
      baseY: dragOffset.y,
    };
  };

  const startHandleDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingWindow(true);
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseX: dragOffset.x,
      baseY: dragOffset.y,
    };
  };

  // Keyboard navigation: Escape, ArrowUp/Down, Enter, Cmd+1..4
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeCategory !== 'all' && !query.trim()) {
          setActiveCategory('all');
        } else {
          onClose();
        }
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        if (e.key === '1') {
          e.preventDefault();
          setActiveCategory((c) => (c === 'courses' ? 'all' : 'courses'));
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          setActiveCategory((c) => (c === 'study' ? 'all' : 'study'));
          return;
        }
        if (e.key === '3') {
          e.preventDefault();
          setActiveCategory((c) => (c === 'actions' ? 'all' : 'actions'));
          return;
        }
        if (e.key === '4') {
          e.preventDefault();
          setActiveCategory((c) => (c === 'people' ? 'all' : 'people'));
          return;
        }
      }

      if (showLookingLoader) return;

      const listLen = showQuickDirectory ? SPOTLIGHT_CATEGORIES.length : results.length;
      if (e.key === 'ArrowDown' && listLen > 0) {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % listLen);
      } else if (e.key === 'ArrowUp' && listLen > 0) {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + listLen) % listLen);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (showQuickDirectory) {
          const picked = SPOTLIGHT_CATEGORIES[selectedIndex];
          if (picked) setActiveCategory(picked.id);
        } else if (results[selectedIndex]) {
          const target = results[selectedIndex]!;
          onClose();
          void navigate(target.to);
        } else if (query.trim()) {
          onClose();
          void navigate(`/search?q=${encodeURIComponent(query.trim())}`);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeCategory,
    query,
    showQuickDirectory,
    showLookingLoader,
    results,
    selectedIndex,
    navigate,
    onClose,
  ]);

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Knowmili Search"
      className="fixed inset-0 z-[140] flex items-start justify-center px-4 pt-[9vh] sm:pt-[11vh]"
    >
      {/* Click-outside backdrop */}
      <div className="fixed inset-0 bg-black/25 backdrop-blur-[2px]" onClick={onClose} />

      {/* Draggable Center-Top Animated Liquid Glass Spotlight Window */}
      <div
        className="relative z-10 w-full max-w-[610px]"
        style={{
          transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)`,
          transition: isDraggingWindow ? 'none' : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div className="spotlight-enter">
          {/* Top Detached Smoked Liquid-Glass Pill Input (Draggable!) */}
          <div
            onPointerDown={startWindowDrag}
            className={`spotlight-glass-pill flex h-[62px] items-center gap-3 rounded-full px-5 sm:px-6 ${
              isDraggingWindow ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or Ask"
              aria-label="Search or Ask"
              className="h-full w-full cursor-text bg-transparent text-[20px] font-medium tracking-[-0.01em] text-white caret-amber-100 placeholder:text-white/55 focus:outline-none sm:text-[22px]"
            />

            {activeCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/25"
              >
                <span>{SPOTLIGHT_CATEGORIES.find((c) => c.id === activeCategory)?.label}</span>
                <X className="h-3 w-3" />
              </button>
            )}

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/14 text-white/80 transition hover:bg-white/25 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {/* Dedicated Drag Handle Icon (Drag Spotlight anywhere on screen) */}
            <button
              type="button"
              onPointerDown={startHandleDrag}
              title="Drag to move search bar anywhere"
              aria-label="Move search bar"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/12 hover:text-white ${
                isDraggingWindow ? 'cursor-grabbing bg-white/15 text-white' : 'cursor-grab'
              }`}
            >
              <GripHorizontal className="h-5 w-5" />
            </button>
          </div>

          {/* Detached Dark Smoked Liquid-Glass Results Sheet (Matching Top Bar Color!) */}
          <div
            onPointerDown={startWindowDrag}
            className="spotlight-glass-sheet mt-2.5 overflow-hidden rounded-[28px] p-2.5"
          >
            {showLookingLoader ? (
              <LookingIntoItLoader label="Looking into it" />
            ) : showQuickDirectory ? (
              <div className="spotlight-results-reveal space-y-0.5 py-1">
                {SPOTLIGHT_CATEGORIES.map((cat, idx) => {
                  const Icon = cat.Icon;
                  const count = items.filter((item) => item.category === cat.id).length;
                  const isActive = selectedIndex === idx;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`flex w-full items-center justify-between rounded-[18px] px-4 py-3 text-left transition ${
                        isActive ? 'bg-white/16 text-white' : 'text-white/90 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <Icon className="h-[18px] w-[18px] text-white/90" />
                        <span className="text-[15px] font-semibold tracking-[-0.01em] text-white">
                          {cat.label}
                        </span>
                        <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-bold text-white/75">
                          {count}
                        </span>
                      </div>
                      <span className="text-xs font-semibold tracking-wide text-white/50">
                        {cat.shortcut}
                      </span>
                    </button>
                  );
                })}

                <div className="mt-1 flex items-center justify-between border-t border-white/12 px-4 pt-2.5 pb-1 text-[11px] font-medium text-white/60">
                  <span>
                    {isLoading
                      ? 'Syncing live courses, theory & teachers…'
                      : `${items.length} live items indexed · Drag bar to move`}
                  </span>
                  <span className="hidden sm:inline">ESC to close · ⌘K anytime</span>
                </div>
              </div>
            ) : (
              <div className="spotlight-results-reveal spotlight-scroll max-h-[360px] space-y-0.5 overflow-y-auto pr-1">
                {results.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <p className="text-sm font-bold text-white">
                      No matching results for &ldquo;{debouncedQuery}&rdquo;
                    </p>
                    <p className="mt-1 text-xs text-white/60">
                      Try searching a course name, JLPT level, kanji, theory note, or teacher.
                    </p>
                    {debouncedQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          void navigate(`/search?q=${encodeURIComponent(debouncedQuery)}`);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/16 px-4 py-1.5 text-xs font-bold text-white hover:bg-white/25"
                      >
                        <span>Open full search page</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {results.map((item, idx) => {
                      const isActive = selectedIndex === idx;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={() => {
                            onClose();
                            void navigate(item.to);
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-4 py-2.5 text-left transition ${
                            isActive
                              ? 'bg-white/18 text-white shadow-xs'
                              : 'text-white/90 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/12">
                              <ItemIcon type={item.iconType} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-semibold text-white">
                                {item.title}
                              </p>
                              <p className="truncate text-[11px] font-medium text-white/60">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="rounded-full bg-white/14 px-2.5 py-0.5 text-[10px] font-bold text-white/85">
                              {item.badge}
                            </span>
                            {isActive && <CornerDownLeft className="h-3.5 w-3.5 text-white/75" />}
                          </div>
                        </button>
                      );
                    })}

                    {debouncedQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          void navigate(`/search?q=${encodeURIComponent(debouncedQuery)}`);
                        }}
                        className="mt-1 flex w-full items-center justify-between rounded-[16px] border-t border-white/12 px-4 py-2.5 text-xs font-bold text-white/85 transition hover:bg-white/12 hover:text-white"
                      >
                        <span>View all results for &ldquo;{debouncedQuery}&rdquo;</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}
