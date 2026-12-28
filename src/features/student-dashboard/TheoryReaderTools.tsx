import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  Bookmark,
  CheckCheck,
  Copy,
  Highlighter,
  MessageSquarePlus,
  Minus,
  NotebookPen,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  applyTheoryHighlights,
  applyTheorySearchMarks,
  clearTheoryMarks,
  readTheorySelection,
  scrollToTheoryMark,
  type TheoryTextSelection,
} from '@/features/student-dashboard/theoryHighlight';
import {
  THEORY_HIGHLIGHT_COLORS,
  newTheoryReaderId,
  type TheoryHighlightColor,
  type TheoryReaderState,
} from '@/features/student-dashboard/theoryReaderShared';

interface TheoryReaderToolsProps {
  bodyRef: RefObject<HTMLDivElement | null>;
  state: TheoryReaderState;
  contentKey: string;
  onChange: (next: TheoryReaderState) => void;
}

export function TheoryReaderTools({
  bodyRef,
  state,
  contentKey,
  onChange,
}: TheoryReaderToolsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCount, setSearchCount] = useState(0);
  const [selection, setSelection] = useState<TheoryTextSelection | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [panel, setPanel] = useState<'notes' | 'remember' | null>(null);
  const [copied, setCopied] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  const selectionRef = useRef<TheoryTextSelection | null>(null);
  stateRef.current = state;
  selectionRef.current = selection;

  useEffect(() => {
    const root = bodyRef.current;
    if (!root) return;
    clearTheoryMarks(root);
    applyTheoryHighlights(root, state.highlights);
    setSearchCount(applyTheorySearchMarks(root, searchQuery));
  }, [bodyRef, contentKey, searchQuery, state.highlights]);

  useEffect(() => {
    const onMouseUp = (event: MouseEvent) => {
      const root = bodyRef.current;
      if (!root) return;
      const target = event.target as Node | null;
      if (target && root.contains(target)) {
        setSelection(readTheorySelection(root));
      }
    };
    document.addEventListener('mouseup', onMouseUp);
    return () => document.removeEventListener('mouseup', onMouseUp);
  }, [bodyRef]);

  const persistSoon = (next: TheoryReaderState) => {
    onChange(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      onChange({ ...next });
    }, 50);
  };

  const addHighlight = (color: TheoryHighlightColor, comment = '') => {
    const current = selectionRef.current;
    if (!current) return;
    const highlight = {
      id: newTheoryReaderId(),
      quote: current.quote,
      prefix: current.prefix,
      suffix: current.suffix,
      color,
      comment: comment.trim(),
      createdAt: new Date().toISOString(),
    };
    persistSoon({ ...stateRef.current, highlights: [...stateRef.current.highlights, highlight] });
    setCommentDraft('');
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const addRemember = (text: string) => {
    const value = text.trim();
    if (!value) return;
    persistSoon({
      ...stateRef.current,
      rememberItems: [
        {
          id: newTheoryReaderId(),
          text: value,
          createdAt: new Date().toISOString(),
        },
        ...stateRef.current.rememberItems,
      ],
    });
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const addNote = () => {
    const text = noteDraft.trim();
    if (!text) return;
    persistSoon({
      ...stateRef.current,
      notes: [
        {
          id: newTheoryReaderId(),
          text,
          quote: selectionRef.current?.quote ?? '',
          createdAt: new Date().toISOString(),
        },
        ...stateRef.current.notes,
      ],
    });
    setNoteDraft('');
  };

  const copySelection = async () => {
    const text = selectionRef.current?.quote || window.getSelection()?.toString() || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  const popupStyle = useMemo(() => {
    if (!selection) return null;
    const top = Math.max(12, selection.rect.top - 56);
    const left = Math.min(window.innerWidth - 280, Math.max(12, selection.rect.left));
    return { top, left };
  }, [selection]);

  return (
    <>
      <div className="sticky top-0 z-20 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Study tools
          </span>
          <div className="flex items-center gap-1 rounded-xl bg-slate-50 p-1">
            {THEORY_HIGHLIGHT_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                title={`Highlight ${color.label}`}
                onClick={() => addHighlight(color.id)}
                className="h-6 w-6 rounded-lg ring-1 ring-black/10"
                style={{ backgroundColor: color.swatch }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (selectionRef.current) addHighlight('yellow', commentDraft);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[#F6FDE8] px-2.5 py-1.5 text-[11px] font-extrabold text-[#11183C]"
          >
            <Highlighter className="h-3.5 w-3.5" />
            Highlight
          </button>
          <button
            type="button"
            onClick={() => addRemember(selectionRef.current?.quote ?? '')}
            className="inline-flex items-center gap-1 rounded-xl bg-[#F6FDE8] px-2.5 py-1.5 text-[11px] font-extrabold text-[#11183C]"
          >
            <Pin className="h-3.5 w-3.5" />
            Remember
          </button>
          <button
            type="button"
            onClick={() => void copySelection()}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-extrabold text-[#11183C]"
          >
            <Copy className="h-3.5 w-3.5" />
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={() =>
              persistSoon({ ...state, bookmarked: !state.bookmarked })
            }
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold ${
              state.bookmarked ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-[#11183C]'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {state.bookmarked ? 'Saved' : 'Bookmark'}
          </button>
          <button
            type="button"
            onClick={() => persistSoon({ ...state, markedRead: !state.markedRead })}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold ${
              state.markedRead ? 'bg-[#58CC02] text-white' : 'bg-slate-100 text-[#11183C]'
            }`}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            {state.markedRead ? 'Read' : 'Mark read'}
          </button>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                persistSoon({ ...state, fontSize: Math.max(13, state.fontSize - 1) })
              }
              className="rounded-lg bg-slate-100 p-1.5"
              title="Smaller text"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-8 text-center text-[11px] font-extrabold">{state.fontSize}</span>
            <button
              type="button"
              onClick={() =>
                persistSoon({ ...state, fontSize: Math.min(24, state.fontSize + 1) })
              }
              className="rounded-lg bg-slate-100 p-1.5"
              title="Larger text"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search in this theory..."
              className="h-9 w-full rounded-xl bg-slate-50 pr-3 pl-8 text-xs font-semibold text-[#11183C] ring-1 ring-slate-200 focus:outline-none"
            />
          </div>
          {searchQuery.trim() && (
            <span className="text-[11px] font-bold text-slate-500">{searchCount} found</span>
          )}
          <button
            type="button"
            onClick={() => setPanel(panel === 'notes' ? null : 'notes')}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-extrabold"
          >
            <NotebookPen className="h-3.5 w-3.5" />
            Notes ({state.highlights.length + state.notes.length})
          </button>
          <button
            type="button"
            onClick={() => setPanel(panel === 'remember' ? null : 'remember')}
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-extrabold"
          >
            <StickyNote className="h-3.5 w-3.5" />
            Remember ({state.rememberItems.length})
          </button>
        </div>
        <p className="mt-2 text-[11px] font-semibold text-slate-500">
          Select any sentence, then highlight it, add a comment, or save it to Remember.
        </p>
      </div>

      {panel && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          {panel === 'notes' ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={noteDraft}
                  onChange={(event) => setNoteDraft(event.target.value)}
                  placeholder="Write a note for this chapter..."
                  className="h-9 flex-1 rounded-xl bg-slate-50 px-3 text-xs font-semibold ring-1 ring-slate-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addNote}
                  className="rounded-xl bg-black px-3 text-[11px] font-extrabold text-[#ADFF2F]"
                >
                  Add note
                </button>
              </div>
              {state.highlights.length === 0 && state.notes.length === 0 ? (
                <p className="text-xs font-semibold text-slate-500">No highlights or comments yet.</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {state.highlights.map((item) => (
                    <div key={item.id} className="rounded-xl bg-slate-50 p-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const root = bodyRef.current;
                          if (root) scrollToTheoryMark(root, item.id);
                        }}
                        className="w-full text-left"
                      >
                        <p className="text-xs font-extrabold text-[#11183C]">{item.quote}</p>
                        {item.comment && (
                          <p className="mt-1 text-[11px] font-semibold text-slate-500">{item.comment}</p>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          persistSoon({
                            ...state,
                            highlights: state.highlights.filter((row) => row.id !== item.id),
                          })
                        }
                        className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-slate-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  ))}
                  {state.notes.map((item) => (
                    <div key={item.id} className="rounded-xl bg-[#F6FDE8] p-2.5">
                      <p className="text-xs font-extrabold text-[#11183C]">{item.text}</p>
                      {item.quote && (
                        <p className="mt-1 text-[11px] font-semibold text-slate-500">{item.quote}</p>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          persistSoon({
                            ...state,
                            notes: state.notes.filter((row) => row.id !== item.id),
                          })
                        }
                        className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-slate-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {state.rememberItems.length === 0 ? (
                <p className="text-xs font-semibold text-slate-500">
                  Select a sentence and tap Remember to keep it here.
                </p>
              ) : (
                state.rememberItems.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-2.5">
                    <p className="text-xs font-extrabold text-[#11183C]">{item.text}</p>
                    <button
                      type="button"
                      onClick={() =>
                        persistSoon({
                          ...state,
                          rememberItems: state.rememberItems.filter((row) => row.id !== item.id),
                        })
                      }
                      className="text-slate-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {selection && popupStyle && (
        <div
          className="fixed z-40 w-[268px] rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl"
          style={{ top: popupStyle.top, left: popupStyle.left }}
        >
          <div className="flex items-center gap-1">
            {THEORY_HIGHLIGHT_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                onClick={() => addHighlight(color.id, commentDraft)}
                className="h-6 w-6 rounded-lg ring-1 ring-black/10"
                style={{ backgroundColor: color.swatch }}
              />
            ))}
            <button
              type="button"
              onClick={() => addRemember(selection.quote)}
              className="ml-auto rounded-lg bg-[#F6FDE8] px-2 py-1 text-[10px] font-extrabold"
            >
              Remember
            </button>
          </div>
          <div className="mt-2 flex gap-1">
            <input
              value={commentDraft}
              onChange={(event) => setCommentDraft(event.target.value)}
              placeholder="Add a comment..."
              className="h-8 flex-1 rounded-lg bg-slate-50 px-2 text-[11px] font-semibold ring-1 ring-slate-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addHighlight('yellow', commentDraft)}
              className="rounded-lg bg-black px-2 text-[10px] font-extrabold text-[#ADFF2F]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
