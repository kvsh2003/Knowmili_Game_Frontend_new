import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FolderPlus,
  GraduationCap,
  GripVertical,
  Languages,
  Palette,
  Plus,
  Save,
  Search,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { broadcastFoundationUpdate } from '@/features/courses/DynamicCategoryPage';
import { useAuthStore } from '@/stores/auth.store';
import type { CountryRecord } from './AdminCountriesPage';

export interface AlphabetSubTopic {
  id: string;
  title: string;
  subtitle?: string;
  tilesPerRow?: number;
}

export interface AlphabetCharacterItem {
  id: string;
  character: string;
  romaji: string;
  meaning: string;
  exampleWord: string;
  exampleMeaning: string;
  subTopicId?: string;
}

export interface AlphabetPracticeRecord {
  id: string;
  countryCode: string;
  categoryId?: string;
  categoryTitle?: string;
  categoryRoute?: string;
  courseId?: string;
  courseTitle?: string;
  scriptName: string;
  scriptBadge?: string;
  title: string;
  description: string;
  cardTitle?: string;
  cardBadge?: string;
  cardDescription?: string;
  cardCtaText?: string;
  cardCtaLink?: string;
  ttsLocale: string;
  accentColor: string;
  xpReward: number;
  displayOrder: number;
  tilesPerRow?: number;
  status: string;
  subTopics?: AlphabetSubTopic[];
  characters: AlphabetCharacterItem[];
  updatedAt?: string;
}

interface CourseCategoryOption {
  id: string;
  title: string;
  badgeLabel?: string;
  ctaLink?: string;
  accentColor?: string;
  countryCode?: string;
  status: string;
}

interface CategoryPageOption {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{
    id: string;
    title: string;
    badgeLabel?: string;
    accentColor?: string;
  }>;
}

interface DirectCourseOption {
  id: string;
  countryCode: string;
  code: string;
  englishName: string;
  level?: string;
}

const COLOR_PRESETS = [
  { name: 'Emerald Green', hex: '#58CC02' },
  { name: 'Electric Blue', hex: '#0B5FFF' },
  { name: 'Amber Gold', hex: '#F59E0B' },
  { name: 'Coral Rose', hex: '#EA596F' },
  { name: 'Vibrant Orange', hex: '#FF7A00' },
  { name: 'Obsidian Black', hex: '#000000' },
] as const;

const COUNTRY_TTS_DEFAULTS: Record<string, string> = {
  JP: 'ja-JP',
  KR: 'ko-KR',
  DE: 'de-DE',
  AU: 'en-AU',
  UK: 'en-GB',
  CA: 'en-CA',
};

const QUICK_SUBTOPIC_TEMPLATES: ReadonlyArray<{
  title: string;
  subtitle: string;
  tilesPerRow: number;
}> = [
  {
    title: 'Gojuon (五十音 — Basic Sounds)',
    subtitle: 'Core 46 foundational kana syllables',
    tilesPerRow: 5,
  },
  {
    title: 'Dakuon & Handakuon (濁音・半濁音)',
    subtitle: 'Voiced (゛) and semi-voiced (゜) sounds',
    tilesPerRow: 5,
  },
  {
    title: 'Yoon (拗音 — Combination Sounds)',
    subtitle: 'Contracted glides with small ゃ, ゅ, ょ',
    tilesPerRow: 3,
  },
  {
    title: 'Basic Vowels',
    subtitle: 'Core vowel sounds & mouth shapes',
    tilesPerRow: 5,
  },
  {
    title: 'Basic Consonants',
    subtitle: 'Core consonant rows & pronunciation',
    tilesPerRow: 5,
  },
];

const STARTER_PRESETS: ReadonlyArray<{
  label: string;
  scriptName: string;
  scriptBadge: string;
  accentColor: string;
  title: string;
  description: string;
  cardTitle: string;
  cardBadge: string;
  cardDescription: string;
  cardCtaText: string;
  ttsLocale: string;
  subTopics: Array<{
    key: string;
    title: string;
    subtitle: string;
    tilesPerRow: number;
  }>;
  characters: Array<Omit<AlphabetCharacterItem, 'id' | 'subTopicId'> & { topicKey: string }>;
}> = [
  {
    label: 'Hiragana (Gojuon + Dakuon + Yoon)',
    scriptName: 'Hiragana',
    scriptBadge: 'あ',
    accentColor: '#58CC02',
    title: 'Complete Hiragana Chart (Gojuon, Dakuon & Yoon)',
    description: 'Master Japanese Hiragana organized by Gojuon, Dakuon, and Yoon sound sets.',
    cardTitle: 'Hiragana Alphabet Practice',
    cardBadge: 'Foundation • Hiragana',
    cardDescription:
      'Learn & practice Japanese Hiragana grouped into Gojuon, Dakuon, and Yoon with native audio.',
    cardCtaText: 'Start Hiragana Practice',
    ttsLocale: 'ja-JP',
    subTopics: [
      {
        key: 'gojuon',
        title: 'Gojuon (五十音 — Basic Sounds)',
        subtitle: 'Foundational Japanese vowel & consonant syllables',
        tilesPerRow: 5,
      },
      {
        key: 'dakuon',
        title: 'Dakuon (濁音 — Voiced Sounds)',
        subtitle: 'Voiced dakuten (゛) & handakuten (゜) syllables',
        tilesPerRow: 5,
      },
      {
        key: 'yoon',
        title: 'Yoon (拗音 — Combination Sounds)',
        subtitle: 'Combined glides formed with small ゃ・ゅ・ょ',
        tilesPerRow: 3,
      },
    ],
    characters: [
      {
        topicKey: 'gojuon',
        character: 'あ',
        romaji: 'a',
        meaning: 'Vowel "a"',
        exampleWord: 'あさ (asa)',
        exampleMeaning: 'Morning',
      },
      {
        topicKey: 'gojuon',
        character: 'い',
        romaji: 'i',
        meaning: 'Vowel "i"',
        exampleWord: 'いえ (ie)',
        exampleMeaning: 'House',
      },
      {
        topicKey: 'gojuon',
        character: 'う',
        romaji: 'u',
        meaning: 'Vowel "u"',
        exampleWord: 'うみ (umi)',
        exampleMeaning: 'Sea',
      },
      {
        topicKey: 'gojuon',
        character: 'え',
        romaji: 'e',
        meaning: 'Vowel "e"',
        exampleWord: 'えき (eki)',
        exampleMeaning: 'Station',
      },
      {
        topicKey: 'gojuon',
        character: 'お',
        romaji: 'o',
        meaning: 'Vowel "o"',
        exampleWord: 'おちゃ (ocha)',
        exampleMeaning: 'Green tea',
      },
      {
        topicKey: 'dakuon',
        character: 'が',
        romaji: 'ga',
        meaning: 'Voiced ka',
        exampleWord: 'がっこう (gakkou)',
        exampleMeaning: 'School',
      },
      {
        topicKey: 'dakuon',
        character: 'ぎ',
        romaji: 'gi',
        meaning: 'Voiced ki',
        exampleWord: 'ぎんこう (ginkou)',
        exampleMeaning: 'Bank',
      },
      {
        topicKey: 'dakuon',
        character: 'ぐ',
        romaji: 'gu',
        meaning: 'Voiced ku',
        exampleWord: 'ぐんて (gunte)',
        exampleMeaning: 'Work gloves',
      },
      {
        topicKey: 'dakuon',
        character: 'げ',
        romaji: 'ge',
        meaning: 'Voiced ke',
        exampleWord: 'げんき (genki)',
        exampleMeaning: 'Healthy / energetic',
      },
      {
        topicKey: 'dakuon',
        character: 'ご',
        romaji: 'go',
        meaning: 'Voiced ko',
        exampleWord: 'ごはん (gohan)',
        exampleMeaning: 'Meal / rice',
      },
      {
        topicKey: 'yoon',
        character: 'きゃ',
        romaji: 'kya',
        meaning: 'ki + small ya',
        exampleWord: 'きゃく (kyaku)',
        exampleMeaning: 'Guest / customer',
      },
      {
        topicKey: 'yoon',
        character: 'きゅ',
        romaji: 'kyu',
        meaning: 'ki + small yu',
        exampleWord: 'きゅうけい (kyuukei)',
        exampleMeaning: 'Break / rest',
      },
      {
        topicKey: 'yoon',
        character: 'きょ',
        romaji: 'kyo',
        meaning: 'ki + small yo',
        exampleWord: 'きょう (kyou)',
        exampleMeaning: 'Today',
      },
    ],
  },
  {
    label: 'Katakana (Gojuon + Dakuon + Yoon)',
    scriptName: 'Katakana',
    scriptBadge: 'ア',
    accentColor: '#0B5FFF',
    title: 'Complete Katakana Chart (Gojuon, Dakuon & Yoon)',
    description:
      'Learn Katakana character sets used for loanwords, menus, and SSW workplace terminology.',
    cardTitle: 'Katakana Alphabet Practice',
    cardBadge: 'Foundation • Katakana',
    cardDescription:
      'Master Katakana grouped into Gojuon, Dakuon, and Yoon for foreign words and technical terms.',
    cardCtaText: 'Start Katakana Practice',
    ttsLocale: 'ja-JP',
    subTopics: [
      {
        key: 'gojuon',
        title: 'Gojuon (五十音 — Basic Katakana)',
        subtitle: 'Core Katakana syllables',
        tilesPerRow: 5,
      },
      {
        key: 'dakuon',
        title: 'Dakuon (濁音 — Voiced Katakana)',
        subtitle: 'Voiced Katakana sounds',
        tilesPerRow: 5,
      },
      {
        key: 'yoon',
        title: 'Yoon (拗音 — Combination Katakana)',
        subtitle: 'Combined Katakana glides (キャ・キュ・キョ)',
        tilesPerRow: 3,
      },
    ],
    characters: [
      {
        topicKey: 'gojuon',
        character: 'ア',
        romaji: 'a',
        meaning: 'Katakana "a"',
        exampleWord: 'アイス (aisu)',
        exampleMeaning: 'Ice cream',
      },
      {
        topicKey: 'gojuon',
        character: 'イ',
        romaji: 'i',
        meaning: 'Katakana "i"',
        exampleWord: 'イス (isu)',
        exampleMeaning: 'Chair',
      },
      {
        topicKey: 'gojuon',
        character: 'ウ',
        romaji: 'u',
        meaning: 'Katakana "u"',
        exampleWord: 'ウール (uuru)',
        exampleMeaning: 'Wool',
      },
      {
        topicKey: 'gojuon',
        character: 'エ',
        romaji: 'e',
        meaning: 'Katakana "e"',
        exampleWord: 'エアコン (eakon)',
        exampleMeaning: 'Air conditioner',
      },
      {
        topicKey: 'gojuon',
        character: 'オ',
        romaji: 'o',
        meaning: 'Katakana "o"',
        exampleWord: 'オレンジ (orenji)',
        exampleMeaning: 'Orange',
      },
      {
        topicKey: 'dakuon',
        character: 'ガ',
        romaji: 'ga',
        meaning: 'Voiced ka',
        exampleWord: 'ガス (gasu)',
        exampleMeaning: 'Gas',
      },
      {
        topicKey: 'dakuon',
        character: 'ギ',
        romaji: 'gi',
        meaning: 'Voiced ki',
        exampleWord: 'ギター (gitaa)',
        exampleMeaning: 'Guitar',
      },
      {
        topicKey: 'dakuon',
        character: 'グ',
        romaji: 'gu',
        meaning: 'Voiced ku',
        exampleWord: 'グラス (gurasu)',
        exampleMeaning: 'Glass',
      },
      {
        topicKey: 'dakuon',
        character: 'ゲ',
        romaji: 'ge',
        meaning: 'Voiced ke',
        exampleWord: 'ゲーム (geemu)',
        exampleMeaning: 'Game',
      },
      {
        topicKey: 'dakuon',
        character: 'ゴ',
        romaji: 'go',
        meaning: 'Voiced ko',
        exampleWord: 'ゴミ (gomi)',
        exampleMeaning: 'Trash / waste',
      },
      {
        topicKey: 'yoon',
        character: 'キャ',
        romaji: 'kya',
        meaning: 'ki + small ya',
        exampleWord: 'キャベツ (kyabetsu)',
        exampleMeaning: 'Cabbage',
      },
      {
        topicKey: 'yoon',
        character: 'キュ',
        romaji: 'kyu',
        meaning: 'ki + small yu',
        exampleWord: 'メニュー (menyuu)',
        exampleMeaning: 'Menu',
      },
      {
        topicKey: 'yoon',
        character: 'キョ',
        romaji: 'kyo',
        meaning: 'ki + small yo',
        exampleWord: 'キョリ (kyori)',
        exampleMeaning: 'Distance',
      },
    ],
  },
];

const EMPTY_CHAR: Omit<AlphabetCharacterItem, 'id'> = {
  character: '',
  romaji: '',
  meaning: '',
  exampleWord: '',
  exampleMeaning: '',
  subTopicId: '',
};

const EMPTY_SUBTOPIC = {
  title: '',
  subtitle: '',
  tilesPerRow: 5,
};

const EMPTY_FORM = {
  countryCode: 'JP',
  categoryId: '',
  courseId: '',
  scriptName: '',
  scriptBadge: 'あ',
  title: '',
  description: '',
  cardTitle: '',
  cardBadge: 'Foundation • Alphabet',
  cardDescription: '',
  cardCtaText: 'Start Alphabet Practice',
  cardCtaLink: '',
  ttsLocale: 'ja-JP',
  accentColor: '#58CC02',
  xpReward: 15,
  displayOrder: 1,
  tilesPerRow: 5,
  status: 'PUBLISHED',
};

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '/courses';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

function speakText(text: string, locale: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale || 'ja-JP';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis errors in unsupported browsers
  }
}

export interface AlphabetSubTopicSummary {
  id: string;
  title: string;
  charCount?: number;
  to?: string;
}

export interface AlphabetPreviewCharacter {
  character: string;
  romaji?: string;
  subTopicId?: string;
}

export function AlphabetCourseCardVisual({
  cardTitle,
  cardBadge,
  cardDescription,
  cardCtaText,
  accentColor,
  scriptBadge,
  courseLabel,
  characterCount,
  xpReward,
  sampleCharacters = [],
  characters = [],
  ctaTo,
  headerExtra,
}: {
  cardTitle: string;
  cardBadge: string;
  cardDescription: string;
  cardCtaText: string;
  accentColor: string;
  scriptBadge?: string;
  courseLabel?: string;
  characterCount: number;
  xpReward: number;
  sampleCharacters?: string[];
  characters?: AlphabetPreviewCharacter[];
  subTopicTitles?: string[];
  subTopicItems?: AlphabetSubTopicSummary[];
  ctaTo?: string;
  headerExtra?: ReactNode;
}) {
  const color = accentColor || '#58CC02';
  const normalizedChars: AlphabetPreviewCharacter[] =
    characters.length > 0
      ? characters.filter((c) => Boolean(c.character?.trim()))
      : sampleCharacters.filter(Boolean).map((ch) => ({ character: ch }));

  // Uniform 5-column aligned letter preview (up to 10 slots = 2 neat rows of 5)
  const maxSlots = 10;
  const hasOverflow = normalizedChars.length > maxSlots || characterCount > maxSlots;
  const visibleChars = hasOverflow
    ? normalizedChars.slice(0, maxSlots - 1)
    : normalizedChars.slice(0, maxSlots);
  const overflowCount = Math.max(0, characterCount - visibleChars.length);

  const ctaControl = ctaTo ? (
    <Link
      to={ctaTo}
      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:brightness-105"
      style={{ backgroundColor: color }}
    >
      <span>{cardCtaText || 'Start Practice'}</span>
      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  ) : (
    <span
      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-xs transition group-hover:brightness-105"
      style={{ backgroundColor: color }}
    >
      <span>{cardCtaText || 'Start Practice'}</span>
      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
    </span>
  );

  return (
    <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/85 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl">
      <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: color }} />
      <div
        className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full opacity-10 blur-2xl"
        style={{ backgroundColor: color }}
      />

      <div className="relative flex flex-1 flex-col justify-between p-6">
        <div>
          {/* Top Row: Script Emblem + Badge Pill */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-white shadow-sm ring-4 ring-slate-50"
                style={{ backgroundColor: color }}
              >
                {scriptBadge?.trim() || 'Aa'}
              </div>
              {courseLabel && (
                <span className="max-w-[140px] truncate text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  {courseLabel}
                </span>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide"
                style={{
                  backgroundColor: `${color}16`,
                  color,
                }}
              >
                {cardBadge || 'Foundation'}
              </span>
              {headerExtra}
            </div>
          </div>

          {/* Full-Width Title & Description */}
          <div className="mt-4">
            {ctaTo ? (
              <Link to={ctaTo} className="block hover:underline">
                <h3 className="text-lg font-extrabold leading-snug tracking-tight text-[#11183C]">
                  {cardTitle || 'Alphabet Course Card Title'}
                </h3>
              </Link>
            ) : (
              <h3 className="text-lg font-extrabold leading-snug tracking-tight text-[#11183C]">
                {cardTitle || 'Alphabet Course Card Title'}
              </h3>
            )}
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[#5A6282]">
              {cardDescription ||
                'Master foundational characters with native audio pronunciation and daily words.'}
            </p>
          </div>

          {/* Clean, Symmetrical 5-Column Letter Grid (No Character Sets Clutter) */}
          {visibleChars.length > 0 && (
            <div className="mt-4 rounded-2xl border border-slate-200/75 bg-slate-50/75 p-3">
              <div className="grid grid-cols-5 gap-2">
                {visibleChars.map((ch, idx) => (
                  <div
                    key={`${ch.character}-${idx}`}
                    className="flex h-13 flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-white px-1 text-center shadow-2xs"
                  >
                    <span className="text-base font-black leading-none text-[#11183C]">
                      {ch.character}
                    </span>
                    {ch.romaji && (
                      <span
                        className="mt-1 max-w-full truncate text-[9px] font-extrabold leading-none"
                        style={{ color }}
                      >
                        {ch.romaji}
                      </span>
                    )}
                  </div>
                ))}
                {overflowCount > 0 && (
                  <div className="flex h-13 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#F6FDE8]/80 px-1 text-center">
                    <span className="text-xs font-black leading-none text-[#11183C]">
                      +{overflowCount}
                    </span>
                    <span className="mt-1 text-[8px] font-bold uppercase leading-none text-slate-500">
                      more
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Meta Chips + Action Button */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-1.5">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
              {characterCount} {characterCount === 1 ? 'Letter' : 'Letters'}
            </span>
            <span className="rounded-lg bg-[#F6FDE8] px-2.5 py-1 text-[11px] font-extrabold text-[#11183C]">
              +{xpReward} XP
            </span>
          </div>

          {ctaControl}
        </div>
      </div>
    </div>
  );
}

export function AdminAlphabetPracticePage() {
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const [searchParams, setSearchParams] = useSearchParams();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Sub-topics state
  const [subTopics, setSubTopics] = useState<AlphabetSubTopic[]>([]);
  const [activeSubTopicId, setActiveSubTopicId] = useState<string>('');
  const [draftSubTopic, setDraftSubTopic] = useState(EMPTY_SUBTOPIC);
  const [editingSubTopicId, setEditingSubTopicId] = useState<string | null>(null);

  // Characters state
  const [characters, setCharacters] = useState<AlphabetCharacterItem[]>([]);
  const [draftChar, setDraftChar] = useState<Omit<AlphabetCharacterItem, 'id'>>(EMPTY_CHAR);
  const [editingCharId, setEditingCharId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: countries = [] } = useQuery<CountryRecord[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryRecord[];
    },
  });

  const { data: courseCategories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageOption[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageOption[];
    },
  });

  const { data: directCourses = [] } = useQuery<DirectCourseOption[]>({
    queryKey: ['admin-courses'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/courses`, { cache: 'no-store' });
      if (!res.ok) return [];
      return (await res.json()) as DirectCourseOption[];
    },
  });

  const { data: items = [], isLoading } = useQuery<AlphabetPracticeRecord[]>({
    queryKey: ['admin-foundation-alphabet'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load alphabet practice sets');
      return (await res.json()) as AlphabetPracticeRecord[];
    },
  });

  // Auto-set next displayOrder when creating a fresh card
  useEffect(() => {
    if (editingId || items.length === 0) return;
    const maxOrder = items.reduce(
      (max, item, idx) => Math.max(max, Number(item.displayOrder) || idx + 1),
      0,
    );
    setForm((prev) =>
      prev.scriptName.trim() === '' && prev.cardTitle.trim() === ''
        ? { ...prev, displayOrder: maxOrder + 1 }
        : prev,
    );
  }, [editingId, items]);

  const categoriesForCountry = useMemo(
    () =>
      courseCategories.filter(
        (cat) => (cat.countryCode ?? 'JP').toUpperCase() === form.countryCode.toUpperCase(),
      ),
    [courseCategories, form.countryCode],
  );

  const selectedCategory = useMemo(
    () => courseCategories.find((c) => c.id === form.categoryId) ?? null,
    [courseCategories, form.categoryId],
  );

  const subCoursesForCategory = useMemo(() => {
    const list: Array<{ id: string; title: string }> = [];
    if (selectedCategory) {
      const targetRoute = normalizeRoute(selectedCategory.ctaLink);
      const matchedPage = categoryPages.find(
        (p) =>
          p.categoryId === selectedCategory.id || normalizeRoute(p.targetRoute) === targetRoute,
      );
      for (const sub of matchedPage?.subCategories ?? []) {
        list.push({ id: sub.id, title: sub.title });
      }
    }
    for (const dc of directCourses) {
      if (
        dc.countryCode.toUpperCase() === form.countryCode.toUpperCase() &&
        !list.some((item) => item.id === dc.id)
      ) {
        list.push({
          id: dc.id,
          title: `${dc.englishName}${dc.level ? ` (${dc.level})` : ''}`,
        });
      }
    }
    return list;
  }, [categoryPages, directCourses, form.countryCode, selectedCategory]);

  const selectedSubCourse = useMemo(
    () => subCoursesForCategory.find((c) => c.id === form.courseId) ?? null,
    [form.courseId, subCoursesForCategory],
  );

  const isCourseSelected = Boolean(form.categoryId || form.courseId);
  const selectedCourseDisplayLabel = selectedSubCourse?.title || selectedCategory?.title || '';

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-foundation-alphabet'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog-foundation-alphabet'] }),
      queryClient.invalidateQueries({ queryKey: ['public-category-page'] }),
      queryClient.invalidateQueries({ queryKey: ['public-catalog-course-categories'] }),
    ]);
    broadcastFoundationUpdate();
  };

  // --- Sub-Topic Actions ---
  const saveSubTopic = () => {
    if (!draftSubTopic.title.trim()) return;
    const cleaned = {
      title: draftSubTopic.title.trim(),
      subtitle: draftSubTopic.subtitle.trim(),
      tilesPerRow: Math.min(
        12,
        Math.max(1, Number(draftSubTopic.tilesPerRow) || form.tilesPerRow || 5),
      ),
    };

    if (editingSubTopicId) {
      setSubTopics((prev) =>
        prev.map((st) => (st.id === editingSubTopicId ? { ...cleaned, id: editingSubTopicId } : st)),
      );
      setActiveSubTopicId(editingSubTopicId);
      setEditingSubTopicId(null);
    } else {
      const newId = `topic-${Date.now()}`;
      setSubTopics((prev) => [...prev, { ...cleaned, id: newId }]);
      setActiveSubTopicId(newId);
      setDraftChar((prev) => ({ ...prev, subTopicId: newId }));
      // If there were unassigned characters before creating the very first sub-topic, attach them cleanly
      if (subTopics.length === 0 && characters.some((c) => !c.subTopicId)) {
        setCharacters((prev) =>
          prev.map((c) => (c.subTopicId ? c : { ...c, subTopicId: newId })),
        );
      }
    }
    setDraftSubTopic({ ...EMPTY_SUBTOPIC, tilesPerRow: form.tilesPerRow || 5 });
  };

  const quickAddSubTopic = (tpl: (typeof QUICK_SUBTOPIC_TEMPLATES)[number]) => {
    const existing = subTopics.find(
      (st) => st.title.trim().toLowerCase() === tpl.title.trim().toLowerCase(),
    );
    if (existing) {
      setActiveSubTopicId(existing.id);
      setDraftChar((prev) => ({ ...prev, subTopicId: existing.id }));
      return;
    }
    const newId = `topic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const created: AlphabetSubTopic = {
      id: newId,
      title: tpl.title,
      subtitle: tpl.subtitle,
      tilesPerRow: tpl.tilesPerRow,
    };
    const wasEmpty = subTopics.length === 0;
    setSubTopics((prev) => [...prev, created]);
    setActiveSubTopicId(newId);
    setDraftChar((prev) => ({ ...prev, subTopicId: newId }));
    if (wasEmpty && characters.some((c) => !c.subTopicId)) {
      setCharacters((prev) => prev.map((c) => (c.subTopicId ? c : { ...c, subTopicId: newId })));
    }
  };

  const moveSubTopic = (idx: number, delta: -1 | 1) => {
    const next = [...subTopics];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const [moved] = next.splice(idx, 1);
    if (moved) next.splice(target, 0, moved);
    setSubTopics(next);
  };

  const updateSubTopicTilesPerRow = (topicId: string, count: number) => {
    const clamped = Math.min(12, Math.max(1, Number(count) || 1));
    setSubTopics((prev) =>
      prev.map((st) => (st.id === topicId ? { ...st, tilesPerRow: clamped } : st)),
    );
  };

  const deleteSubTopic = (topicId: string) => {
    const remaining = subTopics.filter((st) => st.id !== topicId);
    setSubTopics(remaining);
    const fallbackTopicId = remaining[0]?.id ?? '';
    setCharacters((prev) =>
      prev.map((c) => (c.subTopicId === topicId ? { ...c, subTopicId: fallbackTopicId } : c)),
    );
    if (activeSubTopicId === topicId) {
      setActiveSubTopicId(fallbackTopicId);
    }
    if (editingSubTopicId === topicId) {
      setEditingSubTopicId(null);
      setDraftSubTopic(EMPTY_SUBTOPIC);
    }
  };

  // --- Character Actions ---
  const saveCharacterItem = () => {
    if (!draftChar.character.trim()) return;

    let targetTopicId = draftChar.subTopicId || activeSubTopicId;
    if (!targetTopicId && subTopics.length > 0) {
      targetTopicId = subTopics[0]?.id ?? '';
    }

    const cleaned: Omit<AlphabetCharacterItem, 'id'> = {
      character: draftChar.character.trim(),
      romaji: draftChar.romaji.trim(),
      meaning: draftChar.meaning.trim(),
      exampleWord: draftChar.exampleWord.trim(),
      exampleMeaning: draftChar.exampleMeaning.trim(),
      subTopicId: targetTopicId || undefined,
    };

    const next = editingCharId
      ? characters.map((c) => (c.id === editingCharId ? { ...cleaned, id: editingCharId } : c))
      : [...characters, { ...cleaned, id: `char-${Date.now()}` }];

    setCharacters(next);
    setEditingCharId(null);
    setDraftChar({ ...EMPTY_CHAR, subTopicId: targetTopicId });
  };

  const applyPreset = (preset: (typeof STARTER_PRESETS)[number]) => {
    const now = Date.now();
    const topicIdMap = new Map<string, string>();
    const builtTopics: AlphabetSubTopic[] = preset.subTopics.map((st, idx) => {
      const id = `topic-${now}-${idx}`;
      topicIdMap.set(st.key, id);
      return {
        id,
        title: st.title,
        subtitle: st.subtitle,
        tilesPerRow: st.tilesPerRow,
      };
    });

    const firstTopicId = builtTopics[0]?.id ?? '';
    const builtChars: AlphabetCharacterItem[] = preset.characters.map((c, idx) => ({
      id: `char-${now}-${idx}`,
      character: c.character,
      romaji: c.romaji,
      meaning: c.meaning,
      exampleWord: c.exampleWord,
      exampleMeaning: c.exampleMeaning,
      subTopicId: topicIdMap.get(c.topicKey) ?? firstTopicId,
    }));

    setForm((prev) => ({
      ...prev,
      scriptName: preset.scriptName,
      scriptBadge: preset.scriptBadge,
      accentColor: preset.accentColor,
      title: preset.title,
      description: preset.description,
      cardTitle: preset.cardTitle,
      cardBadge: preset.cardBadge,
      cardDescription: preset.cardDescription,
      cardCtaText: preset.cardCtaText,
      ttsLocale: preset.ttsLocale,
    }));
    setSubTopics(builtTopics);
    setActiveSubTopicId(firstTopicId);
    setCharacters(builtChars);
    setEditingSubTopicId(null);
    setDraftSubTopic(EMPTY_SUBTOPIC);
    setEditingCharId(null);
    setDraftChar({ ...EMPTY_CHAR, subTopicId: firstTopicId });
  };

  // Group characters by Sub-Topic for Live Preview
  const groupedPreviewSections = useMemo(() => {
    if (subTopics.length === 0) {
      return [
        {
          id: '__ungrouped__',
          title: 'General Characters',
          subtitle: 'Create Sub-Topics on the left (e.g. Gojuon, Dakuon, Yoon) to group tiles',
          tilesPerRow: form.tilesPerRow || 5,
          isVirtual: true,
          chars: characters,
        },
      ];
    }

    const validTopicIds = new Set(subTopics.map((st) => st.id));
    const sections = subTopics.map((st) => ({
      id: st.id,
      title: st.title,
      subtitle: st.subtitle ?? '',
      tilesPerRow: st.tilesPerRow ?? form.tilesPerRow ?? 5,
      isVirtual: false,
      chars: characters.filter((c) => c.subTopicId === st.id),
    }));

    const unassigned = characters.filter((c) => !c.subTopicId || !validTopicIds.has(c.subTopicId));
    if (unassigned.length > 0) {
      sections.push({
        id: '__unassigned__',
        title: 'Other / Unassigned Characters',
        subtitle: 'Edit any tile below to move it into a Sub-Topic',
        tilesPerRow: form.tilesPerRow || 5,
        isVirtual: true,
        chars: unassigned,
      });
    }

    return sections;
  }, [characters, form.tilesPerRow, subTopics]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form.categoryId && !form.courseId) {
        throw new Error('Step 1: Please select a Course Category / Course first.');
      }
      if (!form.scriptName.trim()) {
        throw new Error('Please enter the Alphabet / Script Name (e.g. Hiragana, Katakana).');
      }
      const effectiveCardTitle = form.cardTitle.trim() || form.title.trim();
      if (!effectiveCardTitle) {
        throw new Error('Step 2: Please enter a Course Card Title for this Alphabet.');
      }

      // Auto-commit any in-progress Sub-Topic edit/draft
      let topicsToSave = subTopics;
      let fallbackTopicId = activeSubTopicId || subTopics[0]?.id || '';
      if (editingSubTopicId && draftSubTopic.title.trim()) {
        topicsToSave = subTopics.map((st) =>
          st.id === editingSubTopicId
            ? {
                id: editingSubTopicId,
                title: draftSubTopic.title.trim(),
                subtitle: draftSubTopic.subtitle.trim(),
                tilesPerRow: Math.min(12, Math.max(1, Number(draftSubTopic.tilesPerRow) || 5)),
              }
            : st,
        );
      } else if (!editingSubTopicId && subTopics.length === 0 && draftSubTopic.title.trim()) {
        const autoTopicId = `topic-${Date.now()}`;
        topicsToSave = [
          {
            id: autoTopicId,
            title: draftSubTopic.title.trim(),
            subtitle: draftSubTopic.subtitle.trim(),
            tilesPerRow: Math.min(12, Math.max(1, Number(draftSubTopic.tilesPerRow) || 5)),
          },
        ];
        fallbackTopicId = autoTopicId;
      }

      // Auto-commit any in-progress Character edit/draft
      let charsToSave = characters;
      const targetCharTopicId = draftChar.subTopicId || fallbackTopicId || undefined;
      if (editingCharId && draftChar.character.trim()) {
        charsToSave = characters.map((c) =>
          c.id === editingCharId
            ? {
                id: editingCharId,
                character: draftChar.character.trim(),
                romaji: draftChar.romaji.trim(),
                meaning: draftChar.meaning.trim(),
                exampleWord: draftChar.exampleWord.trim(),
                exampleMeaning: draftChar.exampleMeaning.trim(),
                subTopicId: targetCharTopicId,
              }
            : c,
        );
      } else if (!editingCharId && characters.length === 0 && draftChar.character.trim()) {
        charsToSave = [
          {
            id: `char-${Date.now()}`,
            character: draftChar.character.trim(),
            romaji: draftChar.romaji.trim(),
            meaning: draftChar.meaning.trim(),
            exampleWord: draftChar.exampleWord.trim(),
            exampleMeaning: draftChar.exampleMeaning.trim(),
            subTopicId: targetCharTopicId,
          },
        ];
      }

      const categoryRoute = selectedCategory?.ctaLink
        ? normalizeRoute(selectedCategory.ctaLink)
        : '';

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          countryCode: form.countryCode,
          categoryId: form.categoryId,
          categoryTitle: selectedCategory?.title ?? '',
          categoryRoute,
          courseId: form.courseId,
          courseTitle: selectedSubCourse?.title ?? '',
          scriptName: form.scriptName.trim(),
          scriptBadge: form.scriptBadge.trim() || form.scriptName.trim().slice(0, 2),
          title: form.title.trim() || effectiveCardTitle,
          description: form.description.trim() || form.cardDescription.trim(),
          cardTitle: effectiveCardTitle,
          cardBadge: form.cardBadge.trim() || `Foundation • ${form.scriptName.trim()}`,
          cardDescription: form.cardDescription.trim() || form.description.trim(),
          cardCtaText: form.cardCtaText.trim() || `Start ${form.scriptName.trim()} Practice`,
          cardCtaLink: form.cardCtaLink.trim(),
          ttsLocale: form.ttsLocale,
          accentColor: form.accentColor,
          xpReward: form.xpReward,
          displayOrder: form.displayOrder,
          tilesPerRow: Math.min(12, Math.max(1, Number(form.tilesPerRow) || 5)),
          status: form.status,
          subTopics: topicsToSave,
          characters: charsToSave,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'Failed to save Alphabet Practice & Course Card');
      }
      return (await res.json()) as AlphabetPracticeRecord;
    },
    onSuccess: async (saved) => {
      await invalidate();
      setFeedback({
        type: 'success',
        text: editingId
          ? `Updated "${saved.cardTitle || saved.title}" (${saved.subTopics?.length ?? 0} Sub-Topics, ${saved.characters?.length ?? 0} Characters).`
          : `Created "${saved.cardTitle || saved.title}" Course Card under ${saved.courseTitle || saved.categoryTitle || saved.countryCode}!`,
      });
      setEditingId(null);
      setForm((prev) => ({
        ...EMPTY_FORM,
        countryCode: prev.countryCode,
        categoryId: prev.categoryId,
        courseId: prev.courseId,
        ttsLocale: prev.ttsLocale,
        displayOrder: items.length + 1,
      }));
      setSubTopics([]);
      setActiveSubTopicId('');
      setEditingSubTopicId(null);
      setDraftSubTopic(EMPTY_SUBTOPIC);
      setCharacters([]);
      setEditingCharId(null);
      setDraftChar(EMPTY_CHAR);
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (record: AlphabetPracticeRecord) => {
      const nextStatus = record.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: record.id,
          countryCode: record.countryCode,
          categoryId: record.categoryId ?? '',
          categoryTitle: record.categoryTitle ?? '',
          categoryRoute: record.categoryRoute ?? '',
          courseId: record.courseId ?? '',
          courseTitle: record.courseTitle ?? '',
          scriptName: record.scriptName,
          scriptBadge: record.scriptBadge ?? '',
          title: record.title,
          description: record.description,
          cardTitle: record.cardTitle ?? record.title,
          cardBadge: record.cardBadge ?? `Foundation • ${record.scriptName}`,
          cardDescription: record.cardDescription ?? record.description,
          cardCtaText: record.cardCtaText ?? `Start ${record.scriptName} Practice`,
          cardCtaLink: record.cardCtaLink ?? '',
          ttsLocale: record.ttsLocale,
          accentColor: record.accentColor,
          xpReward: record.xpReward,
          displayOrder: record.displayOrder,
          tilesPerRow: record.tilesPerRow ?? 5,
          status: nextStatus,
          subTopics: record.subTopics ?? [],
          characters: record.characters,
        }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      return res.json();
    },
    onSuccess: invalidate,
  });

  const reorderMutation = useMutation({
    mutationFn: async (orderedIds: string[]) => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice/reorder`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderedIds }),
        },
      );
      if (!res.ok) throw new Error('Failed to update Alphabet Course Card arrangement order');
      return (await res.json()) as AlphabetPracticeRecord[];
    },
    onMutate: async (orderedIds: string[]) => {
      await queryClient.cancelQueries({ queryKey: ['admin-foundation-alphabet'] });
      const previous = queryClient.getQueryData<AlphabetPracticeRecord[]>([
        'admin-foundation-alphabet',
      ]);
      if (previous) {
        const byId = new Map(previous.map((item) => [item.id, item]));
        const optimistic = orderedIds
          .map((id, idx) => {
            const found = byId.get(id);
            return found ? { ...found, displayOrder: idx + 1 } : null;
          })
          .filter((item): item is AlphabetPracticeRecord => item !== null);
        queryClient.setQueryData(['admin-foundation-alphabet'], optimistic);

        if (editingId) {
          const editedIdx = orderedIds.indexOf(editingId);
          if (editedIdx >= 0) {
            setForm((prev) => ({ ...prev, displayOrder: editedIdx + 1 }));
          }
        }
      }
      return { previous };
    },
    onError: (err: Error, _orderedIds, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['admin-foundation-alphabet'], context.previous);
      }
      setFeedback({ type: 'error', text: err.message });
    },
    onSuccess: async (savedList) => {
      queryClient.setQueryData(['admin-foundation-alphabet'], savedList);
      await invalidate();
      setFeedback({
        type: 'success',
        text: 'Card arrangement order updated and synced to User Side!',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice/${id}`,
        { method: 'DELETE' },
      );
      if (!res.ok) throw new Error('Failed to delete Alphabet Practice set');
      return res.json();
    },
    onSuccess: async () => {
      await invalidate();
      setFeedback({ type: 'success', text: 'Alphabet Course Card & drill deleted.' });
    },
  });

  const startEdit = (record: AlphabetPracticeRecord) => {
    const defaultTiles = Math.min(12, Math.max(1, Number(record.tilesPerRow) || 5));
    let loadedTopics = record.subTopics ?? [];
    let loadedChars = record.characters ?? [];

    // If an older alphabet set has characters but no sub-topics yet, auto-create an initial Sub-Topic
    // so the admin can immediately rename it (e.g. "Gojuon") and add more sets (e.g. "Dakuon", "Yoon").
    if (loadedTopics.length === 0 && loadedChars.length > 0) {
      const initialTopicId = `topic-${Date.now()}`;
      const isJapaneseKana = /hiragana|katakana/i.test(record.scriptName || '');
      loadedTopics = [
        {
          id: initialTopicId,
          title: isJapaneseKana
            ? 'Gojuon (五十音 — Basic Sounds)'
            : `${record.scriptName || 'Basic'} Core Characters`,
          subtitle: 'Foundational character set',
          tilesPerRow: defaultTiles,
        },
      ];
      loadedChars = loadedChars.map((c) => ({
        ...c,
        subTopicId: c.subTopicId || initialTopicId,
      }));
    }

    const firstTopicId = loadedTopics[0]?.id ?? '';

    setEditingId(record.id);
    setForm({
      countryCode: record.countryCode || 'JP',
      categoryId: record.categoryId ?? '',
      courseId: record.courseId ?? '',
      scriptName: record.scriptName || '',
      scriptBadge: record.scriptBadge || record.scriptName?.slice(0, 2) || 'あ',
      title: record.title,
      description: record.description ?? '',
      cardTitle: record.cardTitle || record.title,
      cardBadge: record.cardBadge || `Foundation • ${record.scriptName || 'Alphabet'}`,
      cardDescription: record.cardDescription || record.description || '',
      cardCtaText: record.cardCtaText || `Start ${record.scriptName || 'Alphabet'} Practice`,
      cardCtaLink: record.cardCtaLink ?? '',
      ttsLocale: record.ttsLocale || 'ja-JP',
      accentColor: record.accentColor || '#58CC02',
      xpReward: record.xpReward || 15,
      displayOrder: record.displayOrder || 1,
      tilesPerRow: defaultTiles,
      status: record.status || 'PUBLISHED',
    });
    setSubTopics(loadedTopics);
    setActiveSubTopicId(firstTopicId);
    setEditingSubTopicId(null);
    setDraftSubTopic({ ...EMPTY_SUBTOPIC, tilesPerRow: defaultTiles });
    setCharacters(loadedChars);
    setEditingCharId(null);
    setDraftChar({ ...EMPTY_CHAR, subTopicId: firstTopicId });
    setFeedback(null);
  };

  useEffect(() => {
    const requestedEditId = searchParams.get('editId');
    if (!requestedEditId || items.length === 0) return;
    const found = items.find((item) => item.id === requestedEditId);
    if (found) {
      startEdit(found);
      const next = new URLSearchParams(searchParams);
      next.delete('editId');
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, searchParams]);

  const resetForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, displayOrder: items.length + 1 });
    setSubTopics([]);
    setActiveSubTopicId('');
    setEditingSubTopicId(null);
    setDraftSubTopic(EMPTY_SUBTOPIC);
    setCharacters([]);
    setEditingCharId(null);
    setDraftChar(EMPTY_CHAR);
    setFeedback(null);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCountry = countryFilter === 'ALL' || item.countryCode === countryFilter;
      const matchesCourse =
        courseFilter === 'ALL' ||
        item.categoryId === courseFilter ||
        item.courseId === courseFilter;
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesQuery =
        !q ||
        (item.cardTitle || item.title).toLowerCase().includes(q) ||
        item.scriptName.toLowerCase().includes(q) ||
        (item.categoryTitle ?? '').toLowerCase().includes(q) ||
        (item.courseTitle ?? '').toLowerCase().includes(q) ||
        (item.cardDescription || item.description).toLowerCase().includes(q) ||
        (item.subTopics ?? []).some((st) => st.title.toLowerCase().includes(q));
      return matchesCountry && matchesCourse && matchesStatus && matchesQuery;
    });
  }, [countryFilter, courseFilter, items, search, statusFilter]);

  const applyFilteredCardReorder = (nextFiltered: AlphabetPracticeRecord[]) => {
    const filteredIdSet = new Set(nextFiltered.map((item) => item.id));
    let cursor = 0;
    const merged = items.map((item) => {
      if (!filteredIdSet.has(item.id)) return item;
      const replacement = nextFiltered[cursor];
      cursor += 1;
      return replacement ?? item;
    });
    reorderMutation.mutate(merged.map((item) => item.id));
  };

  const moveCardInVisibleList = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= filteredItems.length ||
      toIndex >= filteredItems.length
    ) {
      return;
    }
    const next = [...filteredItems];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);
    applyFilteredCardReorder(next);
  };

  const totalCharsCount = useMemo(
    () => items.reduce((sum, item) => sum + (item.characters?.length ?? 0), 0),
    [items],
  );

  const activeSubTopicObj = subTopics.find((st) => st.id === activeSubTopicId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-[#000000] uppercase">
            <Languages className="h-3.5 w-3.5" />
            Course Management • Foundation Level Management
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Alphabet Practice</h1>
          <p className="text-xs text-slate-500">
            Select a target Course Category, design a dedicated Course Card per Alphabet, and
            organize character tiles into named Sub-Topics (e.g. Gojuon, Dakuon, Yoon).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700">
            Alphabet Cards: {items.length}
          </span>
          <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-emerald-700">
            Characters: {totalCharsCount}
          </span>
          <span className="rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-[#000000]">
            Published: {items.filter((i) => i.status === 'PUBLISHED').length}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* STEP 1: Select Country & Course Category BEFORE Creating Alphabet */}
      <div className="space-y-4 rounded-2xl bg-white p-6 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#000000] text-xs font-extrabold text-[#ADFF2F]">
              1
            </span>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              Select Country &amp; Target Course First
            </h2>
            {isCourseSelected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2E7D1B]">
                <CheckCircle2 className="h-3 w-3" />
                Bound to: {selectedCourseDisplayLabel}
              </span>
            ) : (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                Required before creating an Alphabet
              </span>
            )}
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Editing
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              1A. Country *
            </label>
            <select
              value={form.countryCode}
              onChange={(e) => {
                const code = e.target.value;
                setForm({
                  ...form,
                  countryCode: code,
                  categoryId: '',
                  courseId: '',
                  ttsLocale: COUNTRY_TTS_DEFAULTS[code] ?? form.ttsLocale,
                });
              }}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
            >
              {countries.length > 0 ? (
                countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flagEmoji ? `${c.flagEmoji} ` : ''}
                    {c.name} ({c.code})
                  </option>
                ))
              ) : (
                <>
                  <option value="JP">Japan (JP)</option>
                  <option value="KR">South Korea (KR)</option>
                  <option value="DE">Germany (DE)</option>
                </>
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              1B. Select Course Category *
            </label>
            <select
              value={form.categoryId}
              onChange={(e) => {
                const nextCatId = e.target.value;
                const cat = courseCategories.find((c) => c.id === nextCatId);
                setForm((prev) => ({
                  ...prev,
                  categoryId: nextCatId,
                  courseId: '',
                  accentColor: cat?.accentColor || prev.accentColor,
                }));
              }}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
            >
              <option value="">-- Select Course Category --</option>
              {categoriesForCountry.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title} ({cat.ctaLink || '/courses'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              1C. Specific Course / Sub-Category (Optional)
            </label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              disabled={!form.categoryId && subCoursesForCategory.length === 0}
              className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold disabled:opacity-50"
            >
              <option value="">
                {form.categoryId
                  ? `-- Entire "${selectedCategory?.title ?? 'Category'}" Foundation --`
                  : '-- Select Course Category First --'}
              </option>
              {subCoursesForCategory.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* STEP 2 & STEP 3 */}
      {!isCourseSelected && !editingId ? (
        <div className="rounded-2xl bg-[#F6FDE8] p-8 text-center space-y-2">
          <GraduationCap className="mx-auto h-8 w-8 text-[#000000]" />
          <h3 className="text-sm font-extrabold text-[#11183C]">
            Select a Course Category above to start creating an Alphabet &amp; its Course Card
          </h3>
          <p className="mx-auto max-w-lg text-xs text-slate-600">
            Once you pick the target Course Category, you can design a separate Course Card for each
            alphabet and organize characters into named Sub-Topics like{' '}
            <strong>Gojuon</strong>, <strong>Dakuon</strong>, and <strong>Yoon</strong>.
          </p>
        </div>
      ) : (
        <>
          {/* Quick Starter Presets */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-md shadow-black/5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
                <Wand2 className="h-3.5 w-3.5 text-[#000000]" />
                Quick Multi-Topic Preset:
              </span>
              {STARTER_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-xs font-bold text-[#000000] transition hover:bg-[#ADFF2F]"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
            {selectedCategory?.ctaLink && (
              <Link
                to={
                  authUser
                    ? `/${authUser.id}${normalizeRoute(selectedCategory.ctaLink)}`
                    : normalizeRoute(selectedCategory.ctaLink)
                }
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0B5FFF] hover:underline"
              >
                <span>
                  Open User Course Category Page ({normalizeRoute(selectedCategory.ctaLink)})
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>

          {/* STEP 2: Design Separate Course Card for THIS Alphabet */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-2xl bg-white p-6 shadow-md shadow-black/5 lg:col-span-7">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#000000] text-xs font-extrabold text-[#ADFF2F]">
                  2
                </span>
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
                    Design Separate Course Card for This Alphabet
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Each alphabet gets its own custom Course Card shown first inside the selected
                    Course Category.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Alphabet / Script Name *
                  </label>
                  <input
                    value={form.scriptName}
                    onChange={(e) => {
                      const nextScript = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        scriptName: nextScript,
                        cardTitle:
                          !prev.cardTitle && nextScript
                            ? `${nextScript} Alphabet Practice`
                            : prev.cardTitle,
                        cardBadge:
                          prev.cardBadge === 'Foundation • Alphabet' && nextScript
                            ? `Foundation • ${nextScript}`
                            : prev.cardBadge,
                        cardCtaText:
                          prev.cardCtaText === 'Start Alphabet Practice' && nextScript
                            ? `Start ${nextScript} Practice`
                            : prev.cardCtaText,
                      }));
                    }}
                    placeholder="e.g. Hiragana, Katakana, Hangul"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Card Emblem
                  </label>
                  <input
                    value={form.scriptBadge}
                    onChange={(e) => setForm({ ...form, scriptBadge: e.target.value.slice(0, 4) })}
                    placeholder="あ / ア / 한"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-center text-sm font-black"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                  >
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="DRAFT">DRAFT</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Course Card Title *
                  </label>
                  <input
                    value={form.cardTitle}
                    onChange={(e) => setForm({ ...form, cardTitle: e.target.value })}
                    placeholder="e.g. Hiragana Alphabet Practice"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Course Card Badge Label
                  </label>
                  <input
                    value={form.cardBadge}
                    onChange={(e) => setForm({ ...form, cardBadge: e.target.value })}
                    placeholder="e.g. Foundation • Hiragana"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                  Course Card Description
                </label>
                <textarea
                  rows={2}
                  value={form.cardDescription}
                  onChange={(e) => setForm({ ...form, cardDescription: e.target.value })}
                  placeholder="Short description displayed on this alphabet's course card..."
                  className="w-full rounded-xl bg-slate-50 p-3 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Card CTA Button Text
                  </label>
                  <input
                    value={form.cardCtaText}
                    onChange={(e) => setForm({ ...form, cardCtaText: e.target.value })}
                    placeholder="Start Hiragana Practice"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    XP Reward
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={form.xpReward}
                    onChange={(e) =>
                      setForm({ ...form, xpReward: Math.max(5, Number(e.target.value) || 15) })
                    }
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Card Display Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm({ ...form, displayOrder: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold text-slate-600 uppercase">
                  Card Accent &amp; Theme Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <Palette className="h-4 w-4 text-slate-500" />
                  {COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.name}
                      onClick={() => setForm({ ...form, accentColor: preset.hex })}
                      className={`h-7 w-7 rounded-full transition ${
                        form.accentColor === preset.hex ? 'scale-110 ring-2 ring-slate-900' : ''
                      }`}
                      style={{ backgroundColor: preset.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={form.accentColor}
                    onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                    aria-label="Custom card color"
                    className="h-8 w-10 cursor-pointer rounded-lg bg-slate-50 p-0.5"
                  />
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {form.accentColor}
                  </span>
                </div>
              </div>
            </div>

            {/* Live Course Card Visual Preview */}
            <div className="flex flex-col justify-center rounded-3xl bg-gradient-to-b from-[#F6FDE8] to-white p-6 lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live Alphabet Course Card Preview
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-600 shadow-xs">
                  {form.countryCode} • #{form.displayOrder}
                </span>
              </div>

              <AlphabetCourseCardVisual
                cardTitle={
                  form.cardTitle ||
                  (form.scriptName ? `${form.scriptName} Alphabet Practice` : '')
                }
                cardBadge={form.cardBadge}
                cardDescription={form.cardDescription || form.description}
                cardCtaText={form.cardCtaText}
                accentColor={form.accentColor}
                scriptBadge={form.scriptBadge}
                courseLabel={selectedCourseDisplayLabel}
                characterCount={characters.length}
                xpReward={form.xpReward}
                characters={characters}
                subTopicItems={subTopics.map((st) => ({
                  id: st.id,
                  title: st.title,
                  charCount: characters.filter((c) => c.subTopicId === st.id).length,
                }))}
              />

              <p className="text-[11px] leading-relaxed text-slate-500">
                When <strong>PUBLISHED</strong>, this exact Course Card appears{' '}
                <strong>first</strong> inside{' '}
                <strong>{selectedCategory?.title || 'the selected Course Category'}</strong> on the
                user side.
              </p>
            </div>
          </div>

          {/* STEP 3: Organize Sub-Topics (Gojuon, Dakuon, Yoon...) & Add Character Tiles */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-5 rounded-2xl bg-white p-6 shadow-md shadow-black/5 lg:col-span-6">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#000000] text-xs font-extrabold text-[#ADFF2F]">
                  3
                </span>
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
                    Organize Sub-Topics &amp; Add Character Tiles
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Group character sets under named Sub-Topics (e.g. Gojuon, Dakuon, Yoon) and set
                    tiles per line for each topic.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Lesson Page Heading
                  </label>
                  <input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Complete Hiragana Chart"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Voice / TTS
                  </label>
                  <input
                    value={form.ttsLocale}
                    onChange={(e) => setForm({ ...form, ttsLocale: e.target.value })}
                    placeholder="ja-JP"
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                    Default Tiles/Line
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={form.tilesPerRow}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tilesPerRow: Math.min(12, Math.max(1, Number(e.target.value) || 1)),
                      })
                    }
                    className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold"
                  />
                </div>
              </div>

              {/* 3A: Sub-Topics Builder (Gojuon, Dakuon, Yoon, etc.) */}
              <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-[#F6FDE8]/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C] uppercase">
                    <FolderPlus className="h-4 w-4 text-[#000000]" />
                    {editingSubTopicId
                      ? '3A. Edit Sub-Topic'
                      : `3A. Sub-Topics / Character Sets (${subTopics.length})`}
                  </span>
                  {editingSubTopicId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubTopicId(null);
                        setDraftSubTopic({
                          ...EMPTY_SUBTOPIC,
                          tilesPerRow: form.tilesPerRow || 5,
                        });
                      }}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {/* One-Click Quick Sub-Topic Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500">
                    Quick Add:
                  </span>
                  {QUICK_SUBTOPIC_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => quickAddSubTopic(tpl)}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#11183C] shadow-2xs ring-1 ring-slate-200/70 transition hover:bg-[#ADFF2F]"
                    >
                      + {tpl.title.split('(')[0]?.trim()} ({tpl.tilesPerRow}/line)
                    </button>
                  ))}
                </div>

                {/* Custom Sub-Topic Inputs */}
                <div className="grid gap-2.5 sm:grid-cols-12">
                  <input
                    value={draftSubTopic.title}
                    onChange={(e) =>
                      setDraftSubTopic({ ...draftSubTopic, title: e.target.value })
                    }
                    placeholder="Sub-Topic Name (e.g. Gojuon, Dakuon, Yoon)"
                    className="h-9 rounded-xl bg-white px-3 text-xs font-bold sm:col-span-5"
                  />
                  <input
                    value={draftSubTopic.subtitle}
                    onChange={(e) =>
                      setDraftSubTopic({ ...draftSubTopic, subtitle: e.target.value })
                    }
                    placeholder="Short note (optional)"
                    className="h-9 rounded-xl bg-white px-3 text-xs sm:col-span-4"
                  />
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={draftSubTopic.tilesPerRow}
                    onChange={(e) =>
                      setDraftSubTopic({
                        ...draftSubTopic,
                        tilesPerRow: Math.min(12, Math.max(1, Number(e.target.value) || 1)),
                      })
                    }
                    title="Tiles per line for this Sub-Topic"
                    placeholder="5"
                    className="h-9 rounded-xl bg-white px-2 text-center text-xs font-extrabold sm:col-span-1"
                  />
                  <Button
                    type="button"
                    onClick={saveSubTopic}
                    className="h-9 rounded-xl bg-[#000000] px-3 text-xs font-bold text-[#ADFF2F] hover:bg-neutral-800 sm:col-span-2"
                  >
                    {editingSubTopicId ? 'Update' : '+ Topic'}
                  </Button>
                </div>

                {/* Active Sub-Topics List */}
                {subTopics.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {subTopics.map((st, idx) => {
                      const isActive = st.id === activeSubTopicId;
                      const topicCharCount = characters.filter((c) => c.subTopicId === st.id).length;
                      return (
                        <div
                          key={st.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
                            isActive
                              ? 'bg-[#000000] text-white shadow-xs'
                              : 'bg-white text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSubTopicId(st.id);
                              setDraftChar((prev) => ({ ...prev, subTopicId: st.id }));
                            }}
                            className="flex flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                                isActive
                                  ? 'bg-[#ADFF2F] text-black'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-extrabold">{st.title}</p>
                              {st.subtitle && (
                                <p
                                  className={`truncate text-[10px] ${
                                    isActive ? 'text-white/75' : 'text-slate-400'
                                  }`}
                                >
                                  {st.subtitle}
                                </p>
                              )}
                            </div>
                          </button>

                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                isActive
                                  ? 'bg-white/15 text-[#ADFF2F]'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {topicCharCount} chars · {st.tilesPerRow ?? form.tilesPerRow}/line
                            </span>
                            <button
                              type="button"
                              onClick={() => moveSubTopic(idx, -1)}
                              title="Move topic up"
                              className="rounded p-1 opacity-75 hover:opacity-100"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveSubTopic(idx, 1)}
                              title="Move topic down"
                              className="rounded p-1 opacity-75 hover:opacity-100"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSubTopicId(st.id);
                                setDraftSubTopic({
                                  title: st.title,
                                  subtitle: st.subtitle ?? '',
                                  tilesPerRow: st.tilesPerRow ?? form.tilesPerRow ?? 5,
                                });
                              }}
                              title="Edit topic"
                              className="rounded p-1 opacity-80 hover:opacity-100"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSubTopic(st.id)}
                              title="Delete topic"
                              className="rounded p-1 text-rose-400 hover:text-rose-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3B: Character Tile Sub-Form (Linked to Selected Sub-Topic) */}
              <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800 uppercase">
                    {editingCharId ? '3B. Edit Character Tile' : '3B. Add Character Tile'}
                    {activeSubTopicObj && !editingCharId ? ` → ${activeSubTopicObj.title}` : ''}
                  </span>
                  {editingCharId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCharId(null);
                        setDraftChar({ ...EMPTY_CHAR, subTopicId: activeSubTopicId });
                      }}
                      className="text-xs font-bold text-slate-500"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {subTopics.length > 0 && (
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                      Assign to Sub-Topic
                    </label>
                    <select
                      value={draftChar.subTopicId || activeSubTopicId || subTopics[0]?.id || ''}
                      onChange={(e) => {
                        setDraftChar({ ...draftChar, subTopicId: e.target.value });
                        if (!editingCharId) setActiveSubTopicId(e.target.value);
                      }}
                      className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold text-[#11183C]"
                    >
                      {subTopics.map((st, idx) => (
                        <option key={st.id} value={st.id}>
                          {idx + 1}. {st.title} ({st.tilesPerRow ?? form.tilesPerRow} tiles/line)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-2.5 sm:grid-cols-5">
                  <input
                    value={draftChar.character}
                    onChange={(e) => setDraftChar({ ...draftChar, character: e.target.value })}
                    placeholder="Char (あ / きゃ)"
                    className="h-9 rounded-xl bg-white px-3 text-center text-sm font-extrabold"
                  />
                  <input
                    value={draftChar.romaji}
                    onChange={(e) => setDraftChar({ ...draftChar, romaji: e.target.value })}
                    placeholder="Sound (a / kya)"
                    className="h-9 rounded-xl bg-white px-3 text-xs font-semibold"
                  />
                  <input
                    value={draftChar.meaning}
                    onChange={(e) => setDraftChar({ ...draftChar, meaning: e.target.value })}
                    placeholder="Hint / Note"
                    className="h-9 rounded-xl bg-white px-3 text-xs"
                  />
                  <input
                    value={draftChar.exampleWord}
                    onChange={(e) => setDraftChar({ ...draftChar, exampleWord: e.target.value })}
                    placeholder="Word (あさ)"
                    className="h-9 rounded-xl bg-white px-3 text-xs font-semibold"
                  />
                  <input
                    value={draftChar.exampleMeaning}
                    onChange={(e) => setDraftChar({ ...draftChar, exampleMeaning: e.target.value })}
                    placeholder="Meaning"
                    className="h-9 rounded-xl bg-white px-3 text-xs"
                  />
                </div>

                <Button
                  type="button"
                  onClick={saveCharacterItem}
                  className="h-8 rounded-xl bg-[#0B5FFF] px-4 text-xs font-bold text-white hover:bg-[#094AD0]"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  {editingCharId ? 'Update Character Tile' : 'Add Character to Sub-Topic'}
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetForm}
                    className="h-10 rounded-xl text-xs font-bold"
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                  className="h-10 rounded-xl bg-[#000000] px-6 text-xs font-bold text-white hover:bg-[#6844BF]"
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  {saveMutation.isPending
                    ? 'Saving...'
                    : editingId
                      ? 'Update Alphabet & Course Card'
                      : 'Save Alphabet & Course Card'}
                </Button>
              </div>
            </div>

            {/* Live Interactive Character Tiles Preview (Grouped by Sub-Topics!) */}
            <div className="space-y-4 rounded-3xl bg-slate-50 p-6 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  <BookOpen className="h-3.5 w-3.5" />
                  Interactive Character Tiles ({characters.length})
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-600 shadow-2xs">
                  {subTopics.length > 0
                    ? `${subTopics.length} Sub-Topic${subTopics.length === 1 ? '' : 's'}`
                    : `${form.tilesPerRow} per line`}
                </span>
              </div>

              {subTopics.length === 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2 shadow-2xs">
                  <span className="text-[11px] font-bold text-slate-600">Tiles per line:</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {[2, 3, 4, 5, 6, 8].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setForm({ ...form, tilesPerRow: count })}
                        className={`h-7 min-w-7 rounded-lg px-2 text-xs font-extrabold transition ${
                          form.tilesPerRow === count
                            ? 'bg-[#000000] text-[#ADFF2F]'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={form.tilesPerRow}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          tilesPerRow: Math.min(12, Math.max(1, Number(e.target.value) || 1)),
                        })
                      }
                      aria-label="Manual tiles per line"
                      className="ml-1 h-7 w-14 rounded-lg bg-slate-100 px-2 text-center text-xs font-extrabold text-slate-900"
                    />
                  </div>
                </div>
              )}

              {characters.length === 0 && subTopics.length === 0 ? (
                <div className="rounded-2xl bg-white p-8 text-center text-xs text-slate-500">
                  Create Sub-Topics (like <strong>Gojuon</strong>, <strong>Dakuon</strong>,{' '}
                  <strong>Yoon</strong>) or load a Quick Multi-Topic Preset above to preview
                  grouped character tiles.
                </div>
              ) : (
                <div className="space-y-5">
                  {groupedPreviewSections.map((sec, secIdx) => {
                    const cols = Math.min(12, Math.max(1, sec.tilesPerRow || 5));
                    const isFocused = !sec.isVirtual && sec.id === activeSubTopicId;
                    return (
                      <div
                        key={sec.id}
                        className={`space-y-3 rounded-2xl border bg-white p-4 shadow-2xs transition ${
                          isFocused ? 'border-slate-900 ring-2 ring-[#ADFF2F]' : 'border-slate-200/80'
                        }`}
                      >
                        {/* Sub-Topic Section Header */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (!sec.isVirtual) {
                                setActiveSubTopicId(sec.id);
                                setDraftChar((prev) => ({ ...prev, subTopicId: sec.id }));
                              }
                            }}
                            className="flex items-center gap-2 text-left"
                          >
                            <span
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-black text-white"
                              style={{ backgroundColor: form.accentColor || '#58CC02' }}
                            >
                              {secIdx + 1}
                            </span>
                            <div>
                              <h3 className="text-xs font-extrabold text-[#11183C]">{sec.title}</h3>
                              {sec.subtitle && (
                                <p className="text-[10px] text-slate-400">{sec.subtitle}</p>
                              )}
                            </div>
                          </button>

                          {/* Per-Sub-Topic Tiles Per Line Control */}
                          {!sec.isVirtual && (
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-400">
                                Tiles/line:
                              </span>
                              {[3, 4, 5, 6].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => updateSubTopicTilesPerRow(sec.id, n)}
                                  className={`h-6 min-w-6 rounded-md px-1.5 text-[10px] font-extrabold ${
                                    cols === n
                                      ? 'bg-[#000000] text-[#ADFF2F]'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={cols}
                                onChange={(e) =>
                                  updateSubTopicTilesPerRow(sec.id, Number(e.target.value) || 1)
                                }
                                className="h-6 w-11 rounded-md bg-slate-100 px-1 text-center text-[10px] font-extrabold"
                              />
                            </div>
                          )}
                        </div>

                        {sec.chars.length === 0 ? (
                          <p className="py-3 text-center text-[11px] text-slate-400">
                            No characters in <strong>{sec.title}</strong> yet — select this topic
                            and add characters on the left.
                          </p>
                        ) : (
                          <div className="overflow-x-auto pb-1">
                            <div
                              className="grid gap-2.5"
                              style={{
                                gridTemplateColumns: `repeat(${cols}, minmax(88px, 1fr))`,
                              }}
                            >
                              {sec.chars.map((ch) => (
                                <div
                                  key={ch.id}
                                  className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3"
                                >
                                  <div className="flex items-start justify-between">
                                    <span className="text-xl font-black text-[#11183C]">
                                      {ch.character}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => speakText(ch.character, form.ttsLocale)}
                                      title="Play pronunciation"
                                      className="rounded-lg bg-[#F6FDE8] p-1.5 text-[#000000] hover:bg-[#ADFF2F]"
                                    >
                                      <Volume2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                  <div className="mt-1">
                                    <p
                                      className="text-xs font-extrabold"
                                      style={{ color: form.accentColor || '#0B5FFF' }}
                                    >
                                      {ch.romaji}
                                    </p>
                                    {ch.exampleWord && (
                                      <p className="mt-1 truncate text-[10px] font-semibold text-slate-700">
                                        {ch.exampleWord}
                                      </p>
                                    )}
                                    {ch.exampleMeaning && (
                                      <p className="truncate text-[10px] text-slate-400">
                                        {ch.exampleMeaning}
                                      </p>
                                    )}
                                  </div>
                                  <div className="mt-1.5 flex items-center justify-between gap-1 pt-1">
                                    {subTopics.length > 1 ? (
                                      <select
                                        value={ch.subTopicId || ''}
                                        onChange={(e) => {
                                          const nextTopicId = e.target.value;
                                          setCharacters((prev) =>
                                            prev.map((item) =>
                                              item.id === ch.id
                                                ? { ...item, subTopicId: nextTopicId }
                                                : item,
                                            ),
                                          );
                                        }}
                                        title="Move character to another Sub-Topic"
                                        className="h-6 max-w-[85px] truncate rounded bg-white px-1 text-[9px] font-bold text-slate-600 ring-1 ring-slate-200"
                                      >
                                        {subTopics.map((st, idx) => (
                                          <option key={st.id} value={st.id}>
                                            {idx + 1}. {st.title.split('(')[0]?.trim()}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <span />
                                    )}
                                    <div className="flex items-center gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCharId(ch.id);
                                          setDraftChar({
                                            character: ch.character,
                                            romaji: ch.romaji,
                                            meaning: ch.meaning,
                                            exampleWord: ch.exampleWord,
                                            exampleMeaning: ch.exampleMeaning,
                                            subTopicId: ch.subTopicId || activeSubTopicId,
                                          });
                                        }}
                                        className="rounded p-1 text-slate-500 hover:bg-white"
                                        aria-label="Edit character"
                                      >
                                        <Edit3 className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setCharacters(characters.filter((c) => c.id !== ch.id))
                                        }
                                        className="rounded p-1 text-rose-500 hover:bg-rose-50"
                                        aria-label="Remove character"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Filters for Created Alphabet Course Cards */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alphabet cards by title, sub-topic (Gojuon, Dakuon, Yoon), or course..."
            className="h-9 w-full rounded-xl bg-slate-50 pr-3 pl-9 text-xs"
          />
        </div>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Countries</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>

        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="h-9 rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Courses</option>
          {courseCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PUBLISHED' | 'DRAFT')}
          className="h-9 rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="DRAFT">DRAFT</option>
        </select>
      </div>

      {/* Saved Alphabet Course Cards Gallery with Card Arrangement Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F6FDE8] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#000000] px-3 py-1 text-[11px] font-extrabold text-[#ADFF2F]">
            <GripVertical className="h-3.5 w-3.5" />
            Card Arrangement Order
          </span>
          <span className="text-xs font-bold text-[#11183C]">
            Drag &amp; drop cards, click ← / → arrows, or pick Position # to change the User-Side
            card order
          </span>
        </div>
        {reorderMutation.isPending && (
          <span className="text-xs font-extrabold text-[#0B5FFF]">Syncing card order...</span>
        )}
      </div>

      {isLoading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-xs text-slate-500">
          Loading alphabet course cards...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-xs text-slate-500">
          No Alphabet Course Cards found. Select a Course Category in Step 1 above to design your
          first Alphabet Course Card.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredItems.map((record, cardIdx) => {
            const courseLabel =
              record.courseTitle && record.categoryTitle
                ? `${record.categoryTitle} • ${record.courseTitle}`
                : record.courseTitle || record.categoryTitle || record.countryCode;
            const isDraggingThis = draggedCardId === record.id;
            const isDragTarget = dragOverCardId === record.id && draggedCardId !== record.id;

            return (
              <div
                key={record.id}
                draggable
                onDragStart={(e) => {
                  setDraggedCardId(record.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', record.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverCardId !== record.id) {
                    setDragOverCardId(record.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverCardId === record.id) {
                    setDragOverCardId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = draggedCardId || e.dataTransfer.getData('text/plain');
                  setDraggedCardId(null);
                  setDragOverCardId(null);
                  if (!sourceId || sourceId === record.id) return;
                  const fromIdx = filteredItems.findIndex((item) => item.id === sourceId);
                  if (fromIdx >= 0) {
                    moveCardInVisibleList(fromIdx, cardIdx);
                  }
                }}
                onDragEnd={() => {
                  setDraggedCardId(null);
                  setDragOverCardId(null);
                }}
                className={`flex flex-col justify-between gap-3 rounded-3xl p-4 transition-all ${
                  isDragTarget
                    ? 'bg-[#F6FDE8] ring-2 ring-[#0B5FFF] shadow-lg'
                    : isDraggingThis
                      ? 'bg-slate-100 opacity-60'
                      : 'bg-slate-50/80'
                }`}
              >
                {/* Top Card Arrangement Order Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2 shadow-2xs ring-1 ring-slate-200/70">
                  <div className="flex items-center gap-2">
                    <span
                      title="Drag card to reorder"
                      className="inline-flex cursor-grab items-center gap-1 rounded-lg bg-[#000000] px-2.5 py-1 text-[11px] font-extrabold text-[#ADFF2F] active:cursor-grabbing"
                    >
                      <GripVertical className="h-3.5 w-3.5" />#{cardIdx + 1}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600">
                      {record.scriptName || 'Alphabet'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="sr-only" htmlFor={`order-select-${record.id}`}>
                      Card position
                    </label>
                    <select
                      id={`order-select-${record.id}`}
                      value={cardIdx}
                      disabled={filteredItems.length <= 1 || reorderMutation.isPending}
                      onChange={(e) => moveCardInVisibleList(cardIdx, Number(e.target.value))}
                      title="Jump card to position"
                      className="h-7 rounded-lg bg-slate-100 px-2 text-[11px] font-extrabold text-[#11183C] disabled:opacity-50"
                    >
                      {filteredItems.map((_, posIdx) => (
                        <option key={posIdx} value={posIdx}>
                          Position #{posIdx + 1}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={cardIdx === 0 || reorderMutation.isPending}
                      onClick={() => moveCardInVisibleList(cardIdx, cardIdx - 1)}
                      title="Move card earlier"
                      aria-label={`Move ${record.cardTitle || record.title} earlier`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition hover:bg-[#ADFF2F] hover:text-black disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={
                        cardIdx === filteredItems.length - 1 || reorderMutation.isPending
                      }
                      onClick={() => moveCardInVisibleList(cardIdx, cardIdx + 1)}
                      title="Move card later"
                      aria-label={`Move ${record.cardTitle || record.title} later`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 transition hover:bg-[#ADFF2F] hover:text-black disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <AlphabetCourseCardVisual
                  cardTitle={record.cardTitle || record.title}
                  cardBadge={record.cardBadge || `Foundation • ${record.scriptName}`}
                  cardDescription={record.cardDescription || record.description}
                  cardCtaText={record.cardCtaText || `Start ${record.scriptName} Practice`}
                  accentColor={record.accentColor || '#58CC02'}
                  scriptBadge={record.scriptBadge || record.scriptName?.slice(0, 2)}
                  courseLabel={courseLabel}
                  characterCount={record.characters?.length ?? 0}
                  xpReward={record.xpReward ?? 15}
                  characters={record.characters ?? []}
                  subTopicItems={(record.subTopics ?? []).map((st) => ({
                    id: st.id,
                    title: st.title,
                    charCount: (record.characters ?? []).filter((c) => c.subTopicId === st.id)
                      .length,
                  }))}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        record.status === 'PUBLISHED'
                          ? 'bg-emerald-100 text-[#2E7D1B]'
                          : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {record.status}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {record.subTopics?.length ?? 0} Sub-Topics
                    </span>
                    <Link
                      to={`/foundation/alphabet/${record.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B5FFF] hover:underline"
                    >
                      <span>Open Practice</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => toggleStatusMutation.mutate(record)}
                      className="h-8 rounded-lg bg-white text-xs font-bold"
                    >
                      {record.status === 'PUBLISHED' ? 'Move to Draft' : 'Publish'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(record)}
                      className="h-8 rounded-lg bg-white text-xs font-bold"
                    >
                      <Edit3 className="mr-1 h-3.5 w-3.5" />
                      Edit Card &amp; Topics
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => deleteMutation.mutate(record.id)}
                      className="h-8 rounded-lg bg-white text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
