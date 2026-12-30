import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ChevronLeft, ChevronRight, Megaphone, Search, Volume2 } from 'lucide-react';
import { env } from '@/config/env';
import { useAuthStore } from '@/stores/auth.store';
import { DirectMarketingBanner } from '@/features/admin-marketing/DirectMarketingBanner';

interface VocabEntry {
  word?: string;
  kana?: string;
  kanji?: string;
  meaning?: string;
  romaji?: string;
}

interface VocabBank {
  id: string;
  title?: string;
  categoryId?: string;
  categoryTitle?: string;
  subCategoryId?: string;
  levelLabel?: string;
  entries?: VocabEntry[];
  items?: VocabEntry[];
  topics?: Array<{
    title?: string;
    tables?: Array<{
      columns?: Array<{ id: string; kind?: string; label?: string }>;
      rows?: Array<{ cells?: Record<string, string> }>;
    }>;
  }>;
}

interface KanjiEntry {
  character?: string;
  kanji?: string;
  onyomi?: string;
  kunyomi?: string;
  meaning?: string;
}

interface KanjiBank {
  id: string;
  title?: string;
  categoryId?: string;
  categoryTitle?: string;
  subCategoryId?: string;
  levelLabel?: string;
  entries?: KanjiEntry[];
  items?: KanjiEntry[];
  chapters?: Array<{
    title?: string;
    kanjiList?: KanjiEntry[];
  }>;
}

const PAGE_SIZE = 20;

function matchesCourse(
  bank: { categoryId?: string; categoryTitle?: string },
  categoryId: string,
  categoryTitle: string,
) {
  if (!categoryId && !categoryTitle) return true;
  if (categoryId && bank.categoryId && bank.categoryId === categoryId) return true;
  if (
    categoryTitle &&
    bank.categoryTitle &&
    bank.categoryTitle.trim().toLowerCase() === categoryTitle.trim().toLowerCase()
  ) {
    return true;
  }
  return !bank.categoryId && !bank.categoryTitle;
}

function speakJapanese(text: string) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}

export function CourseVocabKanjiTables({
  categoryId,
  categoryTitle,
}: {
  categoryId: string;
  categoryTitle: string;
}) {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.id) || 'guest';
  const [activeTab, setActiveTab] = useState<'vocab' | 'kanji'>('vocab');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data: vocabBanks = [] } = useQuery<VocabBank[]>({
    queryKey: ['public-vocab-banks', categoryId, categoryTitle],
    queryFn: async () => {
      try {
        const res = await fetch(`${env.VITE_API_BASE_URL}/admin/vocabulary-banks`);
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    },
  });

  const { data: kanjiBanks = [] } = useQuery<KanjiBank[]>({
    queryKey: ['public-kanji-banks', categoryId, categoryTitle],
    queryFn: async () => {
      try {
        const res = await fetch(`${env.VITE_API_BASE_URL}/admin/kanji-banks`);
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    },
  });

  const vocabRows = useMemo(() => {
    const matched = vocabBanks.filter((b) => matchesCourse(b, categoryId, categoryTitle));
    const source = matched.length > 0 ? matched : vocabBanks;
    const rows: Array<VocabEntry & { bankTitle: string }> = [];
    for (const bank of source) {
      const bankTitle = bank.title || bank.levelLabel || categoryTitle;
      const list = bank.entries ?? bank.items ?? [];
      for (const item of list) {
        rows.push({ ...item, bankTitle });
      }
      for (const topic of bank.topics ?? []) {
        for (const table of topic.tables ?? []) {
          const cols = table.columns ?? [];
          const wordCol = cols.find((c) => c.kind === 'word')?.id ?? cols[0]?.id;
          const readCol = cols.find((c) => c.kind === 'reading')?.id ?? cols[1]?.id;
          const meanCol = cols.find((c) => c.kind === 'meaning')?.id ?? cols[2]?.id;
          for (const row of table.rows ?? []) {
            const cells = row.cells ?? {};
            const word = wordCol ? cells[wordCol] : '';
            const kana = readCol ? cells[readCol] : '';
            const meaning = meanCol ? cells[meanCol] : '';
            if (word || kana || meaning) {
              rows.push({ word, kana, meaning, bankTitle });
            }
          }
        }
      }
    }
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        (r.word ?? '').toLowerCase().includes(q) ||
        (r.kana ?? '').toLowerCase().includes(q) ||
        (r.kanji ?? '').toLowerCase().includes(q) ||
        (r.meaning ?? '').toLowerCase().includes(q),
    );
  }, [vocabBanks, categoryId, categoryTitle, search]);

  const kanjiRows = useMemo(() => {
    const matched = kanjiBanks.filter((b) => matchesCourse(b, categoryId, categoryTitle));
    const source = matched.length > 0 ? matched : kanjiBanks;
    const rows: Array<KanjiEntry & { bankTitle: string }> = [];
    for (const bank of source) {
      const bankTitle = bank.title || bank.levelLabel || categoryTitle;
      const list = bank.entries ?? bank.items ?? [];
      for (const item of list) {
        rows.push({ ...item, bankTitle });
      }
      for (const ch of bank.chapters ?? []) {
        for (const item of ch.kanjiList ?? []) {
          rows.push({ ...item, bankTitle });
        }
      }
    }
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        (r.character ?? r.kanji ?? '').toLowerCase().includes(q) ||
        (r.onyomi ?? '').toLowerCase().includes(q) ||
        (r.kunyomi ?? '').toLowerCase().includes(q) ||
        (r.meaning ?? '').toLowerCase().includes(q),
    );
  }, [kanjiBanks, categoryId, categoryTitle, search]);

  const activeRows = activeTab === 'vocab' ? vocabRows : kanjiRows;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = activeRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <DirectMarketingBanner pageKey="course_subcategory" position="top" />
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('vocab');
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                activeTab === 'vocab'
                  ? 'bg-black text-[#ADFF2F]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Vocabulary ({vocabRows.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('kanji');
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                activeTab === 'kanji'
                  ? 'bg-black text-[#ADFF2F]'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Kanji ({kanjiRows.length})
            </button>
          </div>

          <div className="relative w-full sm:w-44">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search..."
              className="h-8 w-full rounded-full border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs font-semibold outline-none focus:border-black"
            />
          </div>
        </div>

        {pagedRows.length === 0 ? (
          <p className="py-8 text-center text-xs font-semibold text-slate-400">
            No {activeTab === 'vocab' ? 'vocabulary' : 'kanji'} items added yet.
          </p>
        ) : activeTab === 'vocab' ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Word</th>
                  <th className="py-2 pr-2">Kana</th>
                  <th className="py-2">Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(pagedRows as Array<VocabEntry & { bankTitle: string }>).map((row, idx) => (
                  <tr
                    key={idx}
                    onClick={() => speakJapanese(row.kana || row.word || row.romaji || '')}
                    className="cursor-pointer transition hover:bg-emerald-50/70"
                    title="Click to hear pronunciation"
                  >
                    <td className="py-2 pr-2 font-bold text-slate-400">
                      {(safePage - 1) * PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-2 pr-2 font-extrabold text-[#11183C]">
                      <span className="inline-flex items-center gap-1.5">
                        <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
                        {row.word || row.kanji || '—'}
                      </span>
                    </td>
                    <td className="py-2 pr-2 font-semibold text-slate-700">
                      {row.kana || row.romaji || '—'}
                    </td>
                    <td className="py-2 font-medium text-slate-600">{row.meaning || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Kanji</th>
                  <th className="py-2 pr-2">On / Kun</th>
                  <th className="py-2">Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(pagedRows as Array<KanjiEntry & { bankTitle: string }>).map((row, idx) => {
                  const char = row.character || row.kanji || '';
                  return (
                    <tr
                      key={idx}
                      onClick={() => {
                        if (char) {
                          speakJapanese(row.onyomi || row.kunyomi || char);
                        }
                      }}
                      className="cursor-pointer transition hover:bg-indigo-50/70"
                      title="Click to hear pronunciation"
                    >
                      <td className="py-2 pr-2 font-bold text-slate-400">
                        {(safePage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="py-2 pr-2 text-base font-black text-[#11183C]">
                        {char || '—'}
                      </td>
                      <td className="py-2 pr-2 font-semibold text-slate-700">
                        {[row.onyomi, row.kunyomi].filter(Boolean).join(' / ') || '—'}
                      </td>
                      <td className="py-2 font-medium text-slate-600">{row.meaning || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeRows.length > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="text-[11px] font-extrabold text-slate-500">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-full bg-black px-3 py-1 text-[11px] font-bold text-[#ADFF2F] hover:opacity-90 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Advertisement / Sponsored Banner */}
      <DirectMarketingBanner pageKey="course_subcategory" position="bottom" />
      <DirectMarketingBanner pageKey="course_subcategory" position="middle" />
      <div className="rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-sm">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                Sponsored · Ad
              </span>
              <h3 className="mt-0.5 text-sm font-black text-slate-900">
                Master {categoryTitle} Faster with Live 1-on-1 Teachers!
              </h3>
            </div>
          </div>
          <a
            href="/explore"
            className="inline-flex h-9 items-center rounded-full bg-black px-4 text-xs font-extrabold text-[#ADFF2F] transition hover:opacity-90"
          >
            Explore Plans →
          </a>
        </div>
      </div>
    </div>
  );
}
