import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { exploreChildren, useExploreMenu, type ExploreMenuItem } from './exploreMenu';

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

  const second = activeRootId ? exploreChildren(items, activeRootId) : [];
  const third = activeChildId ? exploreChildren(items, activeChildId) : [];

  if (!open) return null;

  const rowClass = (active: boolean) =>
    `flex w-full items-center justify-between px-4 py-2.5 text-left text-sm ${
      active ? 'bg-[#f7f9fa] font-bold text-[#a435f0]' : 'font-medium text-[#1c1d1f] hover:bg-[#f7f9fa]'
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
        <span>{item.label}</span>
        {kids.length > 0 && <ChevronRight className="h-4 w-4 text-[#6a6f73]" />}
      </Link>
    );
  };

  return (
    <div
      className="absolute left-0 top-full z-50 mt-0 flex max-h-[min(78vh,640px)] overflow-hidden border border-[#d1d7dc] bg-white shadow-[0_8px_24px_rgba(28,29,31,0.16)]"
    >
      <div className="w-[260px] overflow-y-auto border-r border-[#d1d7dc] py-2">
        {roots.map((item) =>
          renderLink(item, item.id === activeRootId, () => {
            setActiveRootId(item.id);
            const kids = exploreChildren(items, item.id);
            setActiveChildId(kids[0]?.id ?? null);
          }),
        )}
      </div>
      {second.length > 0 && (
        <div className="w-[260px] overflow-y-auto border-r border-[#d1d7dc] py-2">
          {second.map((item) =>
            renderLink(item, item.id === activeChildId, () => setActiveChildId(item.id)),
          )}
        </div>
      )}
      {third.length > 0 && (
        <div className="w-[260px] overflow-y-auto py-2">
          {third.map((item) => renderLink(item, false, () => undefined))}
        </div>
      )}
    </div>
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
    <div className="border-t border-[#d1d7dc] bg-white px-4 py-3 lg:hidden">
      {roots.map((root) => (
        <div key={root.id} className="border-b border-[#f0f0f0] py-2">
          <Link to={root.path} onClick={onClose} className="block py-1 text-sm font-bold text-[#1c1d1f]">
            {root.label}
          </Link>
          {exploreChildren(items, root.id).map((child) => (
            <div key={child.id} className="pl-3">
              <Link
                to={child.path}
                onClick={onClose}
                className="block py-1 text-sm font-medium text-[#1c1d1f]"
              >
                {child.label}
              </Link>
              {exploreChildren(items, child.id).map((leaf) => (
                <Link
                  key={leaf.id}
                  to={leaf.path}
                  onClick={onClose}
                  className="block py-1 pl-3 text-sm text-[#6a6f73]"
                >
                  {leaf.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
