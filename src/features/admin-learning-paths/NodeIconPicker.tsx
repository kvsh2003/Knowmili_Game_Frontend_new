import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MoreHorizontal } from 'lucide-react';
import {
  MORE_NODE_ICON_OPTIONS,
  PRIMARY_NODE_ICON_OPTIONS,
  type LearningPathNodeIconOption,
} from '@/features/learning-guide/learningPathNodeIcons';

function IconGlyph({
  option,
  className,
}: {
  option: LearningPathNodeIconOption;
  className?: string;
}) {
  if (option.glyph) {
    return <span className={`font-extrabold leading-none ${className ?? ''}`}>{option.glyph}</span>;
  }
  const Icon = option.Icon;
  return Icon ? <Icon className={className ?? 'h-4 w-4'} /> : null;
}

export function NodeIconPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selectedMore = MORE_NODE_ICON_OPTIONS.find((option) => option.key === value) ?? null;

  const filteredMore = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return MORE_NODE_ICON_OPTIONS;
    return MORE_NODE_ICON_OPTIONS.filter(
      (option) =>
        option.label.toLowerCase().includes(needle) || option.key.toLowerCase().includes(needle),
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {PRIMARY_NODE_ICON_OPTIONS.map((option) => {
          const selected = value === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => {
                onChange(option.key);
                setOpen(false);
              }}
              title={option.label}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold transition ${
                selected
                  ? 'bg-[#ADFF2F] text-[#000000]'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <IconGlyph option={option} className={option.glyph ? 'text-sm leading-4' : 'h-4 w-4'} />
              <span className="max-w-full truncate px-0.5">{option.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          title="More node icons"
          aria-expanded={open}
          aria-haspopup="listbox"
          className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[10px] font-bold transition ${
            selectedMore || open
              ? 'bg-[#ADFF2F] text-[#000000]'
              : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
          }`}
        >
          {selectedMore ? (
            <IconGlyph
              option={selectedMore}
              className={selectedMore.glyph ? 'text-sm leading-4' : 'h-4 w-4'}
            />
          ) : (
            <MoreHorizontal className="h-4 w-4" />
          )}
          <span className="inline-flex items-center gap-0.5">
            More
            <ChevronDown className="h-3 w-3" />
          </span>
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          aria-label="More node icons"
          className="absolute left-0 right-0 z-20 mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold text-slate-700">
              More icons ({MORE_NODE_ICON_OPTIONS.length})
            </p>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search icons"
              className="h-8 w-36 rounded-lg bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 outline-none ring-1 ring-slate-200"
            />
          </div>
          <div className="grid max-h-64 grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-7">
            {filteredMore.map((option) => {
              const selected = value === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  title={option.label}
                  onClick={() => {
                    onChange(option.key);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-bold transition ${
                    selected
                      ? 'bg-[#ADFF2F] text-[#000000]'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <IconGlyph option={option} className="h-4 w-4" />
                  <span className="max-w-full truncate">{option.label}</span>
                </button>
              );
            })}
          </div>
          {filteredMore.length === 0 && (
            <p className="py-4 text-center text-[11px] font-semibold text-slate-500">
              No icons match that search.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
