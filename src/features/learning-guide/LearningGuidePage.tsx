import { useState } from 'react';
import { BookOpen, Search } from 'lucide-react';

const GUIDE_CATEGORIES = [
  'All',
  'Grammar',
  'Vocabulary',
  'Hiragana',
  'Katakana',
  'Kanji',
  'Conversation',
  'Listening',
  'Reading',
] as const;

const SAMPLE_GUIDE_ENTRIES = [
  {
    id: 'g1',
    category: 'Grammar',
    title: '〜ています (Continuous / State)',
    pattern: 'Verb て-form + います',
    en: 'Indicates an ongoing action or resulting state.',
    si: 'දැනට සිදුවෙමින් පවතින ක්‍රියාවක් හෝ තත්ත්වයක් දක්වයි.',
    example: 'いま 日本語を 勉強しています。',
  },
  {
    id: 'g2',
    category: 'Hiragana',
    title: 'あ・い・う・え・お (A-Row)',
    pattern: 'Vowels (a, i, u, e, o)',
    en: 'The five foundational Japanese vowel characters.',
    si: 'ජපන් භාෂාවේ මූලික ස්වර අක්ෂර 5.',
    example: 'あさ (asa - morning), いえ (ie - house)',
  },
  {
    id: 'g3',
    category: 'Kanji',
    title: '食 (たべる / ショク — Eat / Food)',
    pattern: 'JLPT N5 • 9 Strokes',
    en: 'Used in 食べる (to eat), 食事 (meal), 外食 (dining out).',
    si: 'ආහාර හා ආහාර ගැනීම සම්බන්ධ වචනවල භාවිතා වේ.',
    example: '毎日 朝ごはんを 食べます。',
  },
  {
    id: 'g4',
    category: 'Conversation',
    title: 'SSW Store & Care Greetings',
    pattern: 'いらっしゃいませ / おつかれさまです',
    en: 'Essential polite greetings in Food Service and Nursing Care.',
    si: 'සේවා ස්ථානවල භාවිතා වන ආචාරශීලී ආමන්ත්‍රණ.',
    example: 'いらっしゃいませ。何名様ですか。',
  },
] as const;

export function LearningGuidePage() {
  const [category, setCategory] = useState<(typeof GUIDE_CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [nativeLang, setNativeLang] = useState<'en' | 'si'>('en');

  const filtered = SAMPLE_GUIDE_ENTRIES.filter((item) => {
    const matchesCat = category === 'All' || item.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.pattern.toLowerCase().includes(q) ||
      item.en.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl  -black/10 bg-white p-6 shadow-md shadow-black/5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            <BookOpen className="h-4 w-4" />
            <span>Interactive Reference</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#11183C]">Learning Guide</h1>
          <p className="text-sm text-[#5A6282]">
            Searchable grammar, vocabulary, kana, kanji, conversation, listening, and reading notes.
          </p>
        </div>

        <select
          value={nativeLang}
          onChange={(e) => setNativeLang(e.target.value as 'en' | 'si')}
          aria-label="Explanation language"
          className="h-10 rounded-xl  -slate-200 bg-[#F6FDE8] px-3 text-sm font-semibold text-[#11183C]"
        >
          <option value="en">Explanation: English</option>
          <option value="si">Explanation: Sinhala (සිංහල)</option>
        </select>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search grammar, kanji, or vocabulary..."
            className="h-10 w-full rounded-xl  -slate-200 bg-white pr-4 pl-10 text-sm text-[#11183C] focus: focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {GUIDE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                category === cat
                  ? 'bg-[#000000] text-white'
                  : 'bg-white text-[#475073] hover:bg-[#F6FDE8]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((entry) => (
          <div
            key={entry.id}
            className="rounded-2xl  -black/10 bg-white p-5 shadow-md shadow-black/5"
          >
            <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-bold text-[#000000]">
              {entry.category}
            </span>
            <h2 className="mt-2.5 text-lg font-extrabold text-[#11183C]">{entry.title}</h2>
            <p className="text-xs font-bold text-[#0B5FFF]">{entry.pattern}</p>
            <p className="mt-2 text-sm text-[#475073]">
              {nativeLang === 'si' ? entry.si : entry.en}
            </p>
            <p className="mt-3 rounded-xl bg-[#F6FDE8] px-3 py-2 text-xs font-semibold text-[#11183C]">
              Example: {entry.example}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
