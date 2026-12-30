import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import {
  searchGlobalItems,
  useGlobalSearchIndex,
  type SearchItemCategory,
} from './globalSearchIndex';

const CATEGORY_LABELS: Record<SearchItemCategory, string> = {
  courses: 'Courses, Tracks & Roadmaps',
  study: 'Theory, Alphabet, Reading, Vocab & Kanji',
  people: 'Verified Teachers & Destinations',
  actions: 'Explore Pages & Actions',
};

export function SearchResultsPage() {
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') ?? '').trim();
  const [draft, setDraft] = useState(query);
  const [activeTab, setActiveTab] = useState<SearchItemCategory | 'all'>('all');
  const user = useAuthStore((state) => state.user);

  const { items, isLoading } = useGlobalSearchIndex(user?.id, true);
  const matched = searchGlobalItems(items, query, activeTab);

  const grouped: Array<{ key: SearchItemCategory; label: string; rows: typeof matched }> = (
    ['courses', 'study', 'people', 'actions'] as SearchItemCategory[]
  )
    .map((key) => ({
      key,
      label: CATEGORY_LABELS[key],
      rows: matched.filter((item) => item.category === key),
    }))
    .filter((g) => g.rows.length > 0);

  return (
    <div className="min-h-screen bg-[#F1F2F6] pb-20 text-[#111111]">
      <section className="w-full px-4 pt-6 pb-4 sm:px-8">
        <div className="mx-auto max-w-[1180px] rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
            {query ? `${matched.length} results for “${query}”` : 'Search Knowmili'}
          </h1>
          <p className="mt-1 text-xs font-medium text-neutral-500 sm:text-sm">
            Live full-web search across courses, tracks, theory notes, kanji, vocabulary, and
            teachers.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setParams(draft.trim() ? { q: draft.trim() } : {});
            }}
            className="mt-5 flex flex-wrap items-center gap-2.5"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Search courses, JLPT N5, hiragana, teachers..."
                className="h-11 w-full rounded-full border border-black/10 bg-[#F8F8FA] pr-4 pl-11 text-sm font-semibold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-11 rounded-full bg-[#111111] px-6 text-xs font-extrabold text-white shadow-xs transition hover:bg-neutral-800"
            >
              Search
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['courses', 'Courses & Tracks'],
                ['study', 'Theory & Banks'],
                ['people', 'Teachers & Countries'],
                ['actions', 'Pages & Actions'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  activeTab === id
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F4F4F7] text-neutral-600 hover:bg-black/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1180px] space-y-8 px-4 pt-4 sm:px-8">
        {isLoading ? (
          <div className="rounded-[24px] bg-white p-8 text-center text-sm font-semibold text-neutral-500">
            Searching live Knowmili index…
          </div>
        ) : matched.length === 0 ? (
          <div className="rounded-[24px] bg-white p-10 text-center">
            <p className="text-base font-black text-[#111111]">No matching results</p>
            <p className="mt-1 text-xs text-neutral-500">
              Try a different keyword like JLPT, Hiragana, Kanji, Japan, or Theory.
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <section key={group.key}>
              <h2 className="text-lg font-black text-[#111111]">{group.label}</h2>
              <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {group.rows.map((item) => (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="group flex flex-col justify-between rounded-[22px] border border-black/[0.06] bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div>
                      <span className="inline-block rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-extrabold text-violet-700">
                        {item.badge}
                      </span>
                      <p className="mt-2.5 text-sm font-black text-[#111111]">{item.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-neutral-500">{item.subtitle}</p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#111111] group-hover:translate-x-0.5 transition">
                      <span>Open</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
