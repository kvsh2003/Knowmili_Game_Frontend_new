import { useState } from 'react';
import { Languages } from 'lucide-react';

const TRANSLATION_ROWS = [
  {
    key: 'Q-N5-001.meaning',
    sourceEn: 'I am a student.',
    targetSi: 'මම ශිෂ්‍යයෙක්මි.',
    status: 'PUBLISHED',
  },
  {
    key: 'TH-WA-001.summary',
    sourceEn: 'Use は (wa) to mark the sentence topic.',
    targetSi: '',
    status: 'MISSING',
  },
] as const;

export function AdminTranslationsPage({
  initialView = 'all',
}: {
  initialView?: 'all' | 'missing' | 'coverage';
}) {
  const [locale, setLocale] = useState('si');
  const [drafts, setDrafts] = useState<Record<string, string>>({
    'Q-N5-001.meaning': TRANSLATION_ROWS[0].targetSi,
    'TH-WA-001.summary': '',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#000000]">
            <Languages className="h-4 w-4" />
            <span>Multilingual Localization</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            {initialView === 'missing'
              ? 'Missing Translations'
              : initialView === 'coverage'
                ? 'Language Coverage'
                : 'All Translations'}
          </h1>
          <p className="text-xs text-slate-500">
            Side-by-side educational translation management with MISSING → DRAFT → IN_REVIEW →
            APPROVED → PUBLISHED workflow.
          </p>
        </div>

        <select
          value={locale}
          onChange={(e) => setLocale(e.target.value)}
          className="h-10 rounded-xl  -slate-200 bg-white px-3 text-xs font-bold"
        >
          <option value="si">Sinhala (සිංහල)</option>
          <option value="ja">Japanese (日本語)</option>
          <option value="en">English</option>
        </select>
      </div>

      <div className="space-y-3">
        {TRANSLATION_ROWS.map((row) => (
          <div
            key={row.key}
            className="grid gap-4 rounded-2xl  -slate-200 bg-white p-5 md:grid-cols-12"
          >
            <div className="md:col-span-5">
              <span className="text-[10px] font-bold text-slate-400">{row.key}</span>
              <p className="mt-1 text-xs font-semibold text-slate-800">{row.sourceEn}</p>
            </div>
            <div className="md:col-span-5">
              <input
                value={drafts[row.key] ?? ''}
                onChange={(e) => setDrafts((p) => ({ ...p, [row.key]: e.target.value }))}
                placeholder={`Enter ${locale.toUpperCase()} translation...`}
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
            <div className="flex items-center justify-end md:col-span-2">
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  row.status === 'MISSING'
                    ? 'bg-rose-50 text-[#EA596F]'
                    : 'bg-emerald-50 text-[#2E7D1B]'
                }`}
              >
                {row.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
