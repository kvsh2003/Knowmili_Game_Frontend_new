import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight, Compass, Sparkles } from 'lucide-react';
import { exploreChildren, useExploreMenu, type ExploreMenuItem } from './exploreMenu';
import './spotlightSearch.css';

export function ExploreMegaMenu({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { data: items = [] } = useExploreMenu();
  const roots = useMemo(() => exploreChildren(items, null), [items]);
  const [activeRootId, setActiveRootId] = useState<string | null>(null);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setActiveRootId(null);
      setActiveChildId(null);
      return;
    }
    const firstWithChildren = roots.find((item) => exploreChildren(items, item.id).length > 0);
    const rootId = firstWithChildren?.id ?? roots[0]?.id ?? null;
    setActiveRootId(rootId);
    const firstChild = rootId ? exploreChildren(items, rootId)[0] : undefined;
    setActiveChildId(firstChild?.id ?? null);
  }, [open, roots, items]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeRoot = roots.find((r) => r.id === activeRootId) ?? null;
  const second = activeRootId ? exploreChildren(items, activeRootId) : [];
  const activeChild = second.find((c) => c.id === activeChildId) ?? null;
  const third = activeChildId ? exploreChildren(items, activeChildId) : [];

  if (!open) return null;

  const rowClass = (active: boolean) =>
    `group flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-[13.5px] transition-all ${
      active
        ? 'bg-white/18 font-bold text-white shadow-xs'
        : 'font-medium text-white/75 hover:bg-white/10 hover:text-white'
    }`;

  const renderLink = (item: ExploreMenuItem, active: boolean, onHover: () => void) => {
    const kids = exploreChildren(items, item.id);
    return (
      <Link
        key={item.id}
        to={item.path}
        onMouseEnter={onHover}
        onFocus={onHover}
        onClick={onClose}
        className={rowClass(active)}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full transition ${
              active ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'bg-white/25'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {kids.length > 0 && (
          <ChevronRight
            className={`h-4 w-4 shrink-0 transition-transform ${
              active ? 'translate-x-0.5 text-white' : 'text-white/45 group-hover:translate-x-0.5 group-hover:text-white/80'
            }`}
          />
        )}
      </Link>
    );
  };

  return (
    <>
      {/* Click-outside dismiss layer */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      <div className="absolute top-full left-0 z-50 pt-4">
        <div className="spotlight-enter spotlight-glass-sheet overflow-hidden rounded-[28px]">
        <div className="flex max-h-[min(72vh,520px)]">
          {/* Column 1: Primary Categories */}
          <div className="spotlight-scroll w-[250px] overflow-y-auto border-r border-white/12 p-3">
            <p className="mb-2 flex items-center gap-1.5 px-3 text-[10px] font-extrabold tracking-[0.14em] text-white/45 uppercase">
              <Compass className="h-3 w-3 text-violet-300" />
              Explore Tracks
            </p>
            <div className="space-y-0.5">
              {roots.map((item) =>
                renderLink(item, item.id === activeRootId, () => {
                  setActiveRootId(item.id);
                  const kids = exploreChildren(items, item.id);
                  setActiveChildId(kids[0]?.id ?? null);
                }),
              )}
            </div>
          </div>

          {/* Column 2: Sub-Categories */}
          {second.length > 0 && (
            <div className="spotlight-scroll w-[250px] overflow-y-auto border-r border-white/12 p-3">
              <p className="mb-2 truncate px-3 text-[10px] font-extrabold tracking-[0.14em] text-white/45 uppercase">
                {activeRoot?.label || 'Topics'}
              </p>
              <div className="space-y-0.5">
                {second.map((item) =>
                  renderLink(item, item.id === activeChildId, () => setActiveChildId(item.id)),
                )}
              </div>
            </div>
          )}

          {/* Column 3: Leaf Specializations */}
          {third.length > 0 && (
            <div className="spotlight-scroll w-[235px] overflow-y-auto p-3">
              <p className="mb-2 truncate px-3 text-[10px] font-extrabold tracking-[0.14em] text-white/45 uppercase">
                {activeChild?.label || 'Specializations'}
              </p>
              <div className="space-y-0.5">
                {third.map((item) => renderLink(item, false, () => undefined))}
              </div>
            </div>
          )}
        </div>

        {/* Sleek Glass Footer Strip */}
        <div className="flex items-center justify-between gap-4 border-t border-white/12 bg-black/20 px-5 py-3">
          <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-[11px] font-semibold text-white/65">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate">Interactive JLPT, JFT-Basic &amp; SSW tracks</span>
          </span>
          <Link
            to="/courses"
            onClick={onClose}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-1.5 text-[11px] font-extrabold text-[#111111] shadow-xs transition hover:bg-neutral-200"
          >
            <span>Browse All Courses</span>
            <ArrowRight className="h-3 w-3 shrink-0" />
          </Link>
        </div>
        </div>
      </div>
    </>
  );
}

export function ExploreMobileMenu({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { data: items = [] } = useExploreMenu();
  const roots = exploreChildren(items, null);
  if (!open) return null;
  return (
    <div className="border-t border-black/8 bg-white px-4 py-3 shadow-lg lg:hidden">
      <div className="space-y-2">
        {roots.map((root) => (
          <div key={root.id} className="rounded-2xl border border-black/[0.06] bg-[#F8F8FA] p-3">
            <Link
              to={root.path}
              onClick={onClose}
              className="block py-1 text-sm font-black text-[#111111]"
            >
              {root.label}
            </Link>
            {exploreChildren(items, root.id).map((child) => (
              <div key={child.id} className="mt-1 pl-3">
                <Link
                  to={child.path}
                  onClick={onClose}
                  className="block py-1 text-xs font-bold text-neutral-700"
                >
                  {child.label}
                </Link>
                {exploreChildren(items, child.id).map((leaf) => (
                  <Link
                    key={leaf.id}
                    to={leaf.path}
                    onClick={onClose}
                    className="block py-0.5 pl-3 text-xs font-medium text-neutral-500"
                  >
                    {leaf.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
