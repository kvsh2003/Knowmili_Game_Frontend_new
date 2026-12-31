export type KanjiReadingUsageType = 'Onyomi' | 'Kunyomi' | 'Special';

export interface KanjiCompoundWord {
  id: string;
  word: string;
  reading: string;
  meaning: string;
  readingType: KanjiReadingUsageType;
}

export interface KanjiCharacterEntry {
  id: string;
  character: string;
  meaning: string;
  onyomi: string;
  kunyomi: string;
  strokeCount: number;
  radical: string;
  radicalMeaning: string;
  levelTag: string;
  mnemonic: string;
  strokeOrderHint: string;
  strokePaths?: string[];
  compounds: KanjiCompoundWord[];
  exampleSentence: string;
  exampleReading: string;
  exampleMeaning: string;
  extraExamples?: Array<{ sentence: string; reading: string; meaning: string }>;
}

export interface KanjiChapterGroup {
  id: string;
  title: string;
  description: string;
  accentColor: string;
  levelBadge: string;
  kanjiList: KanjiCharacterEntry[];
}

export interface KanjiBankRecord {
  id: string;
  categoryId: string;
  categoryTitle: string;
  subCategoryId: string;
  subCategoryTitle: string;
  title: string;
  description: string;
  ttsLocale: string;
  accentColor: string;
  chapters: KanjiChapterGroup[];
  status: string;
  updatedAt?: string;
}

export const KANJI_LEVEL_TAGS = [
  'N5',
  'N4',
  'N3',
  'N2',
  'N1',
  'JFT-A2',
  'SSW',
  'Foundation',
] as const;

export const QUICK_KANJI_CHAPTER_PRESETS: ReadonlyArray<{
  title: string;
  description: string;
  accentColor: string;
  levelBadge: string;
}> = [
  {
    title: 'Numbers & Counting (数字・数え方)',
    description: 'Basic numerals, prices, quantities, and counters.',
    accentColor: '#7C3AED',
    levelBadge: 'Unit 1',
  },
  {
    title: 'Time, Days & Calendar (時間・曜日)',
    description: 'Days of the week, months, hours, and calendar expressions.',
    accentColor: '#0B5FFF',
    levelBadge: 'Unit 2',
  },
  {
    title: 'Nature & Elements (自然・季節)',
    description: 'Sun, moon, water, fire, trees, mountains, and weather.',
    accentColor: '#059669',
    levelBadge: 'Unit 3',
  },
  {
    title: 'People, Family & Study (人・家族・学校)',
    description: 'People, family members, body parts, teachers, and school life.',
    accentColor: '#EA596F',
    levelBadge: 'Unit 4',
  },
  {
    title: 'Places, Directions & Transit (場所・方向・交通)',
    description: 'Directions, stations, shops, buildings, and commuting.',
    accentColor: '#D97706',
    levelBadge: 'Unit 5',
  },
  {
    title: 'Daily Action Verbs & Adjectives (基本動詞・形容詞)',
    description: 'High-frequency action verbs and descriptive adjective Kanji.',
    accentColor: '#58CC02',
    levelBadge: 'Unit 6',
  },
  {
    title: 'Workplace & Safety Signs (職場・安全漢字)',
    description: 'Essential Kanji seen on workplace instructions, labels, and safety signs.',
    accentColor: '#11183C',
    levelBadge: 'SSW / Work',
  },
];

export const COMMON_RADICAL_PRESETS: ReadonlyArray<{
  radical: string;
  meaning: string;
}> = [
  { radical: '人 / 亻', meaning: 'Person' },
  { radical: '日', meaning: 'Sun / Day' },
  { radical: '月', meaning: 'Moon / Month' },
  { radical: '水 / 氵', meaning: 'Water' },
  { radical: '木', meaning: 'Tree / Wood' },
  { radical: '火 / 灬', meaning: 'Fire' },
  { radical: '土', meaning: 'Earth / Soil' },
  { radical: '口', meaning: 'Mouth / Opening' },
  { radical: '言', meaning: 'Speech / Word' },
  { radical: '食', meaning: 'Food / Eat' },
  { radical: '手 / 扌', meaning: 'Hand' },
  { radical: '心 / 忄', meaning: 'Heart / Mind' },
  { radical: '辶', meaning: 'Road / Movement' },
  { radical: '門', meaning: 'Gate' },
  { radical: '子', meaning: 'Child' },
];

export function createEmptyCompoundWord(
  readingType: KanjiReadingUsageType = 'Onyomi',
): KanjiCompoundWord {
  return {
    id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    word: '',
    reading: '',
    meaning: '',
    readingType,
  };
}

export function createEmptyKanjiEntry(levelTag = 'N5'): KanjiCharacterEntry {
  return {
    id: `kj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    character: '',
    meaning: '',
    onyomi: '',
    kunyomi: '',
    strokeCount: 4,
    radical: '',
    radicalMeaning: '',
    levelTag,
    mnemonic: '',
    strokeOrderHint: '',
    compounds: [createEmptyCompoundWord('Onyomi'), createEmptyCompoundWord('Kunyomi')],
    exampleSentence: '',
    exampleReading: '',
    exampleMeaning: '',
  };
}

export function speakKanjiText(text: string, locale = 'ja-JP', rate = 0.85): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const cleaned =
    text
      .replace(/\([^)]*\)/g, '')
      .replace(/[-・]/g, ' ')
      .trim() || text.trim();
  if (!cleaned) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = locale || 'ja-JP';
    utterance.rate = rate;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore unsupported speechSynthesis environments
  }
}

export function kanjiHasContent(entry: KanjiCharacterEntry): boolean {
  return Boolean((entry.character ?? '').trim());
}

export function countKanjiInChapter(chapter: KanjiChapterGroup): number {
  return (chapter.kanjiList ?? []).filter(kanjiHasContent).length;
}

export function countKanjiInBank(bank: KanjiBankRecord): number {
  return (bank.chapters ?? []).reduce((sum, ch) => sum + countKanjiInChapter(ch), 0);
}

export function countCompoundsInBank(bank: KanjiBankRecord): number {
  let total = 0;
  for (const ch of bank.chapters ?? []) {
    for (const kj of ch.kanjiList ?? []) {
      if (!kanjiHasContent(kj)) continue;
      total += (kj.compounds ?? []).filter((c) => (c.word ?? '').trim()).length;
    }
  }
  return total;
}

export function getReadingUsageBadgeStyle(type?: string): string {
  if (type === 'Onyomi') {
    return 'bg-purple-100 text-purple-800 ring-1 ring-purple-200';
  }
  if (type === 'Kunyomi') {
    return 'bg-emerald-100 text-[#2E7D1B] ring-1 ring-emerald-200';
  }
  return 'bg-amber-100 text-amber-800 ring-1 ring-amber-200';
}

export function buildSampleJapaneseKanjiChapters(): KanjiChapterGroup[] {
  return [
    {
      id: 'ch-time-nature',
      title: 'Time, Sun & Nature (時間・自然)',
      description: 'Foundational pictographic Kanji for days, months, water, and mountains.',
      accentColor: '#7C3AED',
      levelBadge: 'Chapter 1',
      kanjiList: [
        {
          id: 'kj-nichi',
          character: '日',
          meaning: 'Day, Sun, Japan (දිනය / ඉර)',
          onyomi: 'ニチ, ジツ (nichi, jitsu)',
          kunyomi: 'ひ, -び, -か (hi, -bi, -ka)',
          strokeCount: 4,
          radical: '日',
          radicalMeaning: 'Sun',
          levelTag: 'N5',
          mnemonic: 'A window looking out at the bright sun with a horizon line across the center.',
          strokeOrderHint: '1. Left vertical down → 2. Top-right corner down → 3. Middle horizontal → 4. Bottom horizontal close.',
          compounds: [
            {
              id: 'c-nihon',
              word: '日本',
              reading: 'にほん (nihon)',
              meaning: 'Japan (ජපානය)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-mainichi',
              word: '毎日',
              reading: 'まいにち (mainichi)',
              meaning: 'Every day (සෑම දිනකම)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-nichiyoubi',
              word: '日曜日',
              reading: 'にちようび (nichiyoubi)',
              meaning: 'Sunday (ඉරිදා)',
              readingType: 'Kunyomi',
            },
          ],
          exampleSentence: '毎日 日本語を べんきょうします。',
          exampleReading: 'まいにち にほんごを べんきょうします。',
          exampleMeaning: 'I study Japanese every day.',
        },
        {
          id: 'kj-getsu',
          character: '月',
          meaning: 'Moon, Month (හඳ / මාසය)',
          onyomi: 'ゲツ, ガツ (getsu, gatsu)',
          kunyomi: 'つき (tsuki)',
          strokeCount: 4,
          radical: '月',
          radicalMeaning: 'Moon',
          levelTag: 'N5',
          mnemonic: 'Shaped like a crescent moon with two soft cloud lines floating across it.',
          strokeOrderHint: '1. Left curved vertical → 2. Top-right hook down → 3. Upper inner bar → 4. Lower inner bar.',
          compounds: [
            {
              id: 'c-getsuyoubi',
              word: '月曜日',
              reading: 'げつようび (getsuyoubi)',
              meaning: 'Monday (සඳුදා)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-kongetsu',
              word: '今月',
              reading: 'こんげつ (kongetsu)',
              meaning: 'This month (මේ මාසය)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-tsuki',
              word: '月',
              reading: 'つき (tsuki)',
              meaning: 'The Moon (හඳ)',
              readingType: 'Kunyomi',
            },
          ],
          exampleSentence: '来月 日本へ 行きます。',
          exampleReading: 'らいげつ にほんへ いきます。',
          exampleMeaning: 'I will go to Japan next month.',
        },
        {
          id: 'kj-mizu',
          character: '水',
          meaning: 'Water (ජලය)',
          onyomi: 'スイ (sui)',
          kunyomi: 'みず (mizu)',
          strokeCount: 4,
          radical: '水',
          radicalMeaning: 'Water',
          levelTag: 'N5',
          mnemonic: 'A central flowing river stream with water splashes on both left and right.',
          strokeOrderHint: '1. Center vertical hook → 2. Left splash angle → 3. Top-right short stroke → 4. Right sweeping splash.',
          compounds: [
            {
              id: 'c-mizu',
              word: '水',
              reading: 'みず (mizu)',
              meaning: 'Water (වතුර)',
              readingType: 'Kunyomi',
            },
            {
              id: 'c-suiyoubi',
              word: '水曜日',
              reading: 'すいようび (suiyoubi)',
              meaning: 'Wednesday (බදාදා)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-suidou',
              word: '水道',
              reading: 'すいどう (suidou)',
              meaning: 'Water supply / Tap water',
              readingType: 'Onyomi',
            },
          ],
          exampleSentence: 'つめたい 水を のみます。',
          exampleReading: 'つめたい みずを のみます。',
          exampleMeaning: 'I drink cold water.',
        },
      ],
    },
    {
      id: 'ch-people-study',
      title: 'People, Learning & School (人・学習・学校)',
      description: 'Essential Kanji for people, students, teachers, and education.',
      accentColor: '#0B5FFF',
      levelBadge: 'Chapter 2',
      kanjiList: [
        {
          id: 'kj-hito',
          character: '人',
          meaning: 'Person, Human (මිනිසා / පුද්ගලයා)',
          onyomi: 'ジン, ニン (jin, nin)',
          kunyomi: 'ひと (hito)',
          strokeCount: 2,
          radical: '人',
          radicalMeaning: 'Person',
          levelTag: 'N5',
          mnemonic: 'Two legs striding forward — a person standing upright.',
          strokeOrderHint: '1. Top-center sweep down-left → 2. From center sweep down-right.',
          compounds: [
            {
              id: 'c-hito',
              word: '人',
              reading: 'ひと (hito)',
              meaning: 'Person (පුද්ගලයා)',
              readingType: 'Kunyomi',
            },
            {
              id: 'c-nihonjin',
              word: '日本人',
              reading: 'にほんじん (nihonjin)',
              meaning: 'Japanese person',
              readingType: 'Onyomi',
            },
            {
              id: 'c-hitori',
              word: '一人',
              reading: 'ひとり (hitori)',
              meaning: 'One person / Alone (තනිවම)',
              readingType: 'Special',
            },
          ],
          exampleSentence: 'あの 人は だれですか。',
          exampleReading: 'あの ひとは だれですか。',
          exampleMeaning: 'Who is that person?',
        },
        {
          id: 'kj-gaku',
          character: '学',
          meaning: 'Study, Learning, Science (ඉගෙනීම)',
          onyomi: 'ガク (gaku)',
          kunyomi: 'まな.ぶ (manabu)',
          strokeCount: 8,
          radical: '子',
          radicalMeaning: 'Child',
          levelTag: 'N5',
          mnemonic: 'A child (子) under a school roof crowned with three sparks of knowledge.',
          strokeOrderHint: '1–3. Top three sparks → 4–5. Roof cover → 6–8. Child (子) underneath.',
          compounds: [
            {
              id: 'c-gakusei',
              word: '学生',
              reading: 'がくせい (gakusei)',
              meaning: 'Student (ශිෂ්‍යයා)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-gakkou',
              word: '学校',
              reading: 'がっこう (gakkou)',
              meaning: 'School (පාසල)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-daigaku',
              word: '大学',
              reading: 'だいがく (daigaku)',
              meaning: 'University (විශ්වවිද්‍යාලය)',
              readingType: 'Onyomi',
            },
          ],
          exampleSentence: 'わたしは 大学の 学生です。',
          exampleReading: 'わたしは だいがくの がくせいです。',
          exampleMeaning: 'I am a university student.',
        },
        {
          id: 'kj-sen',
          character: '先',
          meaning: 'Before, Ahead, Previous (පෙර / ඉදිරියෙන්)',
          onyomi: 'セン (sen)',
          kunyomi: 'さき (saki)',
          strokeCount: 6,
          radical: '儿',
          radicalMeaning: 'Legs',
          levelTag: 'N5',
          mnemonic: 'Walking legs (儿) carrying someone ahead of everyone else.',
          strokeOrderHint: '1. Short left slant → 2. Upper horizontal → 3. Center vertical → 4. Wide horizontal → 5–6. Left & right legs.',
          compounds: [
            {
              id: 'c-sensei',
              word: '先生',
              reading: 'せんせい (sensei)',
              meaning: 'Teacher / Instructor (ගුරුවරයා)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-senshuu',
              word: '先週',
              reading: 'せんしゅう (senshuu)',
              meaning: 'Last week (ගිය සතිය)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-saki',
              word: 'お先に',
              reading: 'おさきに (osaki ni)',
              meaning: 'Excuse me for leaving first',
              readingType: 'Kunyomi',
            },
          ],
          exampleSentence: '田中先生は やさしいです。',
          exampleReading: 'たなかせんせいは やさしいです。',
          exampleMeaning: 'Teacher Tanaka is kind.',
        },
      ],
    },
    {
      id: 'ch-daily-actions',
      title: 'Core Action & Life Kanji (基本動詞)',
      description: 'High-frequency verb Kanji used in daily meals, travel, and work.',
      accentColor: '#58CC02',
      levelBadge: 'Chapter 3',
      kanjiList: [
        {
          id: 'kj-shoku',
          character: '食',
          meaning: 'Eat, Food, Meal (ආහාර / කනවා)',
          onyomi: 'ショク (shoku)',
          kunyomi: 'た.べる (taberu)',
          strokeCount: 9,
          radical: '食',
          radicalMeaning: 'Food',
          levelTag: 'N5',
          mnemonic: 'A roof (人) covering a good (良) warm bowl of rice.',
          strokeOrderHint: '1–2. Top roof canopy → 3. Top dot → 4–9. Good bowl body & bottom sweep.',
          compounds: [
            {
              id: 'c-taberu',
              word: '食べる',
              reading: 'たべる (taberu)',
              meaning: 'To eat (කනවා)',
              readingType: 'Kunyomi',
            },
            {
              id: 'c-shokudou',
              word: '食堂',
              reading: 'しょくどう (shokudou)',
              meaning: 'Dining hall / Cafeteria',
              readingType: 'Onyomi',
            },
            {
              id: 'c-choushoku',
              word: '朝食',
              reading: 'ちょうしょく (choushoku)',
              meaning: 'Breakfast (උදෑසන ආහාරය)',
              readingType: 'Onyomi',
            },
          ],
          exampleSentence: '食堂で ひるごはんを 食べます。',
          exampleReading: 'しょくどうで ひるごはんを たべます。',
          exampleMeaning: 'I eat lunch at the cafeteria.',
        },
        {
          id: 'kj-ikou',
          character: '行',
          meaning: 'Go, Travel, Conduct, Line (යනවා)',
          onyomi: 'コウ, ギョウ (kou, gyou)',
          kunyomi: 'い.く, おこな.う (iku, okonau)',
          strokeCount: 6,
          radical: '行',
          radicalMeaning: 'Go / Crossroads',
          levelTag: 'N5',
          mnemonic: 'A four-way street intersection where footsteps go forward.',
          strokeOrderHint: '1–3. Left stepping radical (彳) → 4–5. Right two horizontals → 6. Right vertical hook.',
          compounds: [
            {
              id: 'c-iku',
              word: '行く',
              reading: 'いく (iku)',
              meaning: 'To go (යනවා)',
              readingType: 'Kunyomi',
            },
            {
              id: 'c-ginkou',
              word: '銀行',
              reading: 'ぎんこう (ginkou)',
              meaning: 'Bank (බැංකුව)',
              readingType: 'Onyomi',
            },
            {
              id: 'c-ryokou',
              word: '旅行',
              reading: 'りょこう (ryokou)',
              meaning: 'Travel / Trip (සංචාරය)',
              readingType: 'Onyomi',
            },
          ],
          exampleSentence: 'あした 銀行へ 行きます。',
          exampleReading: 'あした ぎんこうへ いきます。',
          exampleMeaning: 'Tomorrow I will go to the bank.',
        },
      ],
    },
  ];
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

/**
 * Returns published non-empty Kanji Banks that belong to courses the user is actively enrolled in / doing.
 * If empty, User Dashboard hides the "Kanji Bank" navigation item cleanly.
 */
export function filterKanjiBanksForActiveUser({
  uid,
  publishedBanks,
  startedCourses,
  subCategories,
  categories,
  alphabetProgress = [],
  publishedAlphabets = [],
  readingProgress = [],
}: {
  uid: string;
  publishedBanks: KanjiBankRecord[];
  startedCourses: Array<{ subCategoryId?: string; categoryPageRoute?: string }>;
  subCategories: Array<{ id: string; categoryId: string; targetRoute?: string }>;
  categories: Array<{ id: string; ctaLink?: string }>;
  alphabetProgress?: Array<{ practiceId: string; completedCharacterIds?: string[] }>;
  publishedAlphabets?: Array<{ id: string; categoryId?: string; courseId?: string }>;
  readingProgress?: Array<{ subCategoryId?: string }>;
}): KanjiBankRecord[] {
  const nonEmptyBanks = publishedBanks.filter(
    (b) => b.status === 'PUBLISHED' && countKanjiInBank(b) > 0,
  );
  if (nonEmptyBanks.length === 0) return [];

  const activeSubIds = new Set<string>();
  const activeCatIds = new Set<string>();
  const activeRoutes = new Set<string>();

  const mergedStarted = [...startedCourses];
  if (typeof window !== 'undefined' && uid) {
    try {
      const localRaw = localStorage.getItem(`knowmili_started_courses_${uid}`);
      if (localRaw) {
        const parsed = JSON.parse(localRaw) as Array<{
          subCategoryId?: string;
          categoryPageRoute?: string;
        }>;
        if (Array.isArray(parsed)) mergedStarted.push(...parsed);
      }
    } catch {
      // ignore
    }
  }

  for (const sc of mergedStarted) {
    if (sc.subCategoryId) activeSubIds.add(sc.subCategoryId);
    const r = normalizeRoute(sc.categoryPageRoute);
    if (r && r !== '/courses') activeRoutes.add(r);
  }

  for (const rp of readingProgress) {
    if (rp.subCategoryId) activeSubIds.add(rp.subCategoryId);
  }

  const startedAlphaIds = new Set<string>();
  for (const ap of alphabetProgress) {
    if (ap.practiceId && (ap.completedCharacterIds?.length ?? 0) > 0) {
      startedAlphaIds.add(ap.practiceId);
    }
  }
  if (typeof window !== 'undefined' && uid) {
    for (const alpha of publishedAlphabets) {
      try {
        const raw = localStorage.getItem(`knowmili_alphabet_done_${uid}_${alpha.id}`);
        if (raw && (JSON.parse(raw) as string[]).length > 0) {
          startedAlphaIds.add(alpha.id);
        }
      } catch {
        // ignore
      }
    }
  }
  for (const alpha of publishedAlphabets) {
    if (!startedAlphaIds.has(alpha.id)) continue;
    if (alpha.categoryId) activeCatIds.add(alpha.categoryId);
    if (alpha.courseId) activeSubIds.add(alpha.courseId);
  }

  for (const sub of subCategories) {
    if (activeSubIds.has(sub.id)) {
      if (sub.categoryId) activeCatIds.add(sub.categoryId);
      const tr = normalizeRoute(sub.targetRoute);
      if (tr) activeRoutes.add(tr);
    }
  }
  for (const cat of categories) {
    const cr = normalizeRoute(cat.ctaLink);
    if (cr && activeRoutes.has(cr)) {
      activeCatIds.add(cat.id);
    }
  }

  if (activeSubIds.size === 0 && activeCatIds.size === 0) {
    return nonEmptyBanks;
  }

  const matched = nonEmptyBanks.filter((bank) => {
    if (bank.subCategoryId && activeSubIds.has(bank.subCategoryId)) return true;
    if (bank.categoryId && activeCatIds.has(bank.categoryId)) return true;
    return false;
  });
  return matched.length > 0 ? matched : nonEmptyBanks;
}

const KANJI_SYNC_CHANNEL = 'knowmili-kanji-bank-sync';
const KANJI_SYNC_STORAGE_KEY = 'knowmili_kanji_bank_updated_at';
const KANJI_SYNC_EVENT = 'knowmili:kanji-bank-updated';

export function broadcastKanjiUpdate(): void {
  const payload = { updatedAt: Date.now() };
  try {
    localStorage.setItem(KANJI_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(KANJI_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(KANJI_SYNC_EVENT, { detail: payload }));
  }
}

export function subscribeKanjiUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(KANJI_SYNC_CHANNEL);
      ch.onmessage = () => onUpdate();
    }
  } catch {
    ch = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === KANJI_SYNC_STORAGE_KEY) onUpdate();
  };
  const onCustom = () => onUpdate();

  window.addEventListener('storage', onStorage);
  window.addEventListener(KANJI_SYNC_EVENT, onCustom);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(KANJI_SYNC_EVENT, onCustom);
  };
}
