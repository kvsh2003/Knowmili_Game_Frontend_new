export type VocabularyColumnKind =
  | 'word'
  | 'reading'
  | 'meaning'
  | 'word_type'
  | 'example'
  | 'text';

export interface VocabularyColumnDef {
  id: string;
  label: string;
  kind: VocabularyColumnKind;
  speakable: boolean;
}

export interface VocabularyGridRow {
  id: string;
  wordType: string;
  pronunciationOverride?: string;
  cells: Record<string, string>;
}

export interface VocabularySubTopicTable {
  id: string;
  subTopicTitle: string;
  subtitle?: string;
  columns: VocabularyColumnDef[];
  rows: VocabularyGridRow[];
}

export interface VocabularyTopicGroup {
  id: string;
  title: string;
  description?: string;
  defaultWordType: string;
  accentColor: string;
  tables: VocabularySubTopicTable[];
}

export interface VocabularyBankRecord {
  id: string;
  categoryId: string;
  categoryTitle: string;
  subCategoryId: string;
  subCategoryTitle: string;
  title: string;
  description: string;
  ttsLocale: string;
  accentColor: string;
  topics: VocabularyTopicGroup[];
  status: string;
  updatedAt?: string;
}

export const WORD_TYPE_OPTIONS = [
  'Noun',
  'Verb',
  'い-Adjective',
  'な-Adjective',
  'Adverb',
  'Particle',
  'Expression',
  'Counter',
  'Workplace Term',
] as const;

export function getWordTypeBadgeStyle(wordType?: string): string {
  const normalized = (wordType ?? '').toLowerCase();
  if (normalized.includes('verb')) {
    return 'bg-emerald-100 text-[#2E7D1B] ring-1 ring-emerald-200';
  }
  if (normalized.includes('noun')) {
    return 'bg-blue-100 text-[#0B5FFF] ring-1 ring-blue-200';
  }
  if (normalized.includes('adj')) {
    return 'bg-amber-100 text-amber-800 ring-1 ring-amber-200';
  }
  if (normalized.includes('adv')) {
    return 'bg-purple-100 text-purple-700 ring-1 ring-purple-200';
  }
  if (normalized.includes('particle')) {
    return 'bg-rose-100 text-rose-700 ring-1 ring-rose-200';
  }
  return 'bg-[#F6FDE8] text-[#11183C] ring-1 ring-slate-200';
}

export const QUICK_TOPIC_PRESETS: ReadonlyArray<{
  title: string;
  defaultWordType: string;
  accentColor: string;
  suggestedSubTopics: string[];
}> = [
  {
    title: 'Nouns (名詞)',
    defaultWordType: 'Noun',
    accentColor: '#0B5FFF',
    suggestedSubTopics: [
      'People & Family',
      'Places & Buildings',
      'Food & Drinks',
      'Time & Calendar',
      'Daily Objects',
      'Transportation',
    ],
  },
  {
    title: 'Verbs (動詞)',
    defaultWordType: 'Verb',
    accentColor: '#58CC02',
    suggestedSubTopics: [
      'Daily Action Verbs',
      'Group 1 (U-Verbs / 五段動詞)',
      'Group 2 (Ru-Verbs / 一段動詞)',
      'Irregular Verbs (する・くる)',
      'Workplace & Movement Verbs',
    ],
  },
  {
    title: 'Adjectives (形容詞)',
    defaultWordType: 'い-Adjective',
    accentColor: '#F59E0B',
    suggestedSubTopics: [
      'い-Adjectives (い形容詞)',
      'な-Adjectives (な形容詞)',
      'Feelings & Weather',
    ],
  },
  {
    title: 'Adverbs & Expressions (副詞・表現)',
    defaultWordType: 'Expression',
    accentColor: '#EA596F',
    suggestedSubTopics: [
      'Greetings & Polite Phrases',
      'Frequency & Time Adverbs',
      'Store & Workplace Phrases',
    ],
  },
];

export function createDefaultColumns(defaultWordType = 'Noun'): VocabularyColumnDef[] {
  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  if (defaultWordType.toLowerCase().includes('verb')) {
    return [
      { id: `col-word-${uid}`, label: 'Verb (Dictionary / Script)', kind: 'word', speakable: true },
      { id: `col-masu-${uid}`, label: 'Polite Form (ます形)', kind: 'text', speakable: true },
      { id: `col-read-${uid}`, label: 'Reading / Romaji', kind: 'reading', speakable: false },
      { id: `col-mean-${uid}`, label: 'Meaning', kind: 'meaning', speakable: false },
      { id: `col-type-${uid}`, label: 'Word Type', kind: 'word_type', speakable: false },
      { id: `col-ex-${uid}`, label: 'Example Sentence', kind: 'example', speakable: true },
    ];
  }
  return [
    { id: `col-word-${uid}`, label: 'Word (Script)', kind: 'word', speakable: true },
    { id: `col-read-${uid}`, label: 'Reading / Romaji', kind: 'reading', speakable: false },
    { id: `col-mean-${uid}`, label: 'Meaning', kind: 'meaning', speakable: false },
    { id: `col-type-${uid}`, label: 'Word Type', kind: 'word_type', speakable: false },
    { id: `col-ex-${uid}`, label: 'Example Sentence', kind: 'example', speakable: true },
  ];
}

export function createEmptyGridRow(
  columns: VocabularyColumnDef[],
  defaultWordType = 'Noun',
): VocabularyGridRow {
  const cells: Record<string, string> = {};
  for (const col of columns) {
    cells[col.id] = col.kind === 'word_type' ? defaultWordType : '';
  }
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    wordType: defaultWordType,
    cells,
  };
}

export function speakVocabularyText(text: string, locale = 'ja-JP', rate = 0.88): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const cleaned = text.replace(/\([^)]*\)/g, '').trim() || text.trim();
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

export function rowHasAnyContent(row: VocabularyGridRow, columns: VocabularyColumnDef[]): boolean {
  for (const col of columns) {
    if (col.kind === 'word_type') continue;
    if ((row.cells?.[col.id] ?? '').trim()) return true;
  }
  return false;
}

export function countWordsInTable(table: VocabularySubTopicTable): number {
  return (table.rows ?? []).filter((r) => rowHasAnyContent(r, table.columns ?? [])).length;
}

export function countWordsInTopic(topic: VocabularyTopicGroup): number {
  return (topic.tables ?? []).reduce((sum, tbl) => sum + countWordsInTable(tbl), 0);
}

export function countWordsInBank(bank: VocabularyBankRecord): number {
  return (bank.topics ?? []).reduce((sum, tp) => sum + countWordsInTopic(tp), 0);
}

export function buildSampleJapaneseVocabTopics(): VocabularyTopicGroup[] {
  // 1. NOUNS TOPIC (with 2 Sub-Topic Tables: People & Family + Places & Buildings)
  const nounColsPeople: VocabularyColumnDef[] = [
    { id: 'nc1', label: 'Word (日本語)', kind: 'word', speakable: true },
    { id: 'nc2', label: 'Reading / Romaji', kind: 'reading', speakable: false },
    { id: 'nc3', label: 'Meaning', kind: 'meaning', speakable: false },
    { id: 'nc4', label: 'Word Type', kind: 'word_type', speakable: false },
    { id: 'nc5', label: 'Example Sentence', kind: 'example', speakable: true },
  ];

  const nounColsPlaces: VocabularyColumnDef[] = [
    { id: 'np1', label: 'Word (日本語)', kind: 'word', speakable: true },
    { id: 'np2', label: 'Reading / Romaji', kind: 'reading', speakable: false },
    { id: 'np3', label: 'Meaning', kind: 'meaning', speakable: false },
    { id: 'np4', label: 'Word Type', kind: 'word_type', speakable: false },
    { id: 'np5', label: 'Example Sentence', kind: 'example', speakable: true },
  ];

  // 2. VERBS TOPIC (with Custom Polite Form & Verb Group columns!)
  const verbCols: VocabularyColumnDef[] = [
    { id: 'vc1', label: 'Dictionary Form', kind: 'word', speakable: true },
    { id: 'vc2', label: 'Polite Form (ます形)', kind: 'text', speakable: true },
    { id: 'vc3', label: 'Reading / Romaji', kind: 'reading', speakable: false },
    { id: 'vc4', label: 'Meaning', kind: 'meaning', speakable: false },
    { id: 'vc5', label: 'Verb Group', kind: 'text', speakable: false },
    { id: 'vc6', label: 'Word Type', kind: 'word_type', speakable: false },
    { id: 'vc7', label: 'Example Sentence', kind: 'example', speakable: true },
  ];

  return [
    {
      id: 'topic-nouns',
      title: 'Nouns (名詞)',
      description: 'Essential people, places, and everyday nouns grouped by sub-topic.',
      defaultWordType: 'Noun',
      accentColor: '#0B5FFF',
      tables: [
        {
          id: 'tbl-nouns-people',
          subTopicTitle: 'People & Family (ひと・かぞく)',
          subtitle: 'Pronouns, occupations, and family members',
          columns: nounColsPeople,
          rows: [
            {
              id: 'r-p1',
              wordType: 'Noun',
              cells: {
                nc1: 'わたし',
                nc2: 'watashi',
                nc3: 'I / Me (මම)',
                nc4: 'Noun',
                nc5: 'わたしは がくせい です。',
              },
            },
            {
              id: 'r-p2',
              wordType: 'Noun',
              cells: {
                nc1: 'せんせい',
                nc2: 'sensei',
                nc3: 'Teacher (ගුරුතුමා / ගුරුතුමිය)',
                nc4: 'Noun',
                nc5: 'たなかさんは にほんごの せんせい です。',
              },
            },
            {
              id: 'r-p3',
              wordType: 'Noun',
              cells: {
                nc1: 'ともだち',
                nc2: 'tomodachi',
                nc3: 'Friend (මිතුරා)',
                nc4: 'Noun',
                nc5: 'ともだちと えいがを みます。',
              },
            },
            {
              id: 'r-p4',
              wordType: 'Noun',
              cells: {
                nc1: 'かぞく',
                nc2: 'kazoku',
                nc3: 'Family (පවුල)',
                nc4: 'Noun',
                nc5: 'かぞくは よにん です。',
              },
            },
          ],
        },
        {
          id: 'tbl-nouns-places',
          subTopicTitle: 'Places & Buildings (ばしょ・たてもの)',
          subtitle: 'Common city locations, workplaces, and institutions',
          columns: nounColsPlaces,
          rows: [
            {
              id: 'r-pl1',
              wordType: 'Noun',
              cells: {
                np1: 'がっこう',
                np2: 'gakkou',
                np3: 'School (පාසල)',
                np4: 'Noun',
                np5: 'まいにち がっこうへ いきます。',
              },
            },
            {
              id: 'r-pl2',
              wordType: 'Noun',
              cells: {
                np1: 'かいしゃ',
                np2: 'kaisha',
                np3: 'Company / Office (ආයතනය)',
                np4: 'Noun',
                np5: 'でんしゃで かいしゃへ いきます。',
              },
            },
            {
              id: 'r-pl3',
              wordType: 'Noun',
              cells: {
                np1: 'えき',
                np2: 'eki',
                np3: 'Train Station (දුම්රිය ස්ථානය)',
                np4: 'Noun',
                np5: 'えきの まえで あいましょう。',
              },
            },
            {
              id: 'r-pl4',
              wordType: 'Noun',
              cells: {
                np1: 'びょういん',
                np2: 'byouin',
                np3: 'Hospital (රෝහල)',
                np4: 'Noun',
                np5: 'あそこに びょういんが あります。',
              },
            },
          ],
        },
      ],
    },
    {
      id: 'topic-verbs',
      title: 'Verbs (動詞)',
      description: 'Core action and movement verbs with dictionary & polite ます forms.',
      defaultWordType: 'Verb',
      accentColor: '#58CC02',
      tables: [
        {
          id: 'tbl-verbs-daily',
          subTopicTitle: 'Daily Action Verbs (まいにちの どうし)',
          subtitle: 'Essential daily routine & study verbs',
          columns: verbCols,
          rows: [
            {
              id: 'r-v1',
              wordType: 'Verb',
              cells: {
                vc1: 'たべる',
                vc2: 'たべます',
                vc3: 'taberu / tabemasu',
                vc4: 'To eat (කනවා)',
                vc5: 'Group 2 (Ru-Verb)',
                vc6: 'Verb',
                vc7: 'あさごはんを たべます。',
              },
            },
            {
              id: 'r-v2',
              wordType: 'Verb',
              cells: {
                vc1: 'のむ',
                vc2: 'のみます',
                vc3: 'nomu / nomimasu',
                vc4: 'To drink (බොනවා)',
                vc5: 'Group 1 (U-Verb)',
                vc6: 'Verb',
                vc7: 'まいあさ おちゃを のみます。',
              },
            },
            {
              id: 'r-v3',
              wordType: 'Verb',
              cells: {
                vc1: 'いく',
                vc2: 'いきます',
                vc3: 'iku / ikimasu',
                vc4: 'To go (යනවා)',
                vc5: 'Group 1 (U-Verb)',
                vc6: 'Verb',
                vc7: 'にほんへ いきます。',
              },
            },
            {
              id: 'r-v4',
              wordType: 'Verb',
              cells: {
                vc1: 'べんきょうする',
                vc2: 'べんきょうします',
                vc3: 'benkyou suru',
                vc4: 'To study (ඉගෙන ගන්නවා)',
                vc5: 'Group 3 (Irregular)',
                vc6: 'Verb',
                vc7: 'まいにち にほんごを べんきょうします。',
              },
            },
          ],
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
 * Determines which published Vocabulary Banks belong to courses that this user is actively doing.
 * If the user is NOT doing any course that has a published Vocabulary Bank (with at least 1 word),
 * returns [] so the User Dashboard hides the "Vocabulary" section completely.
 */
export function filterVocabularyBanksForActiveUser({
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
  publishedBanks: VocabularyBankRecord[];
  startedCourses: Array<{ subCategoryId?: string; categoryPageRoute?: string }>;
  subCategories: Array<{ id: string; categoryId: string; targetRoute?: string }>;
  categories: Array<{ id: string; ctaLink?: string }>;
  alphabetProgress?: Array<{ practiceId: string; completedCharacterIds?: string[] }>;
  publishedAlphabets?: Array<{ id: string; categoryId?: string; courseId?: string }>;
  readingProgress?: Array<{ subCategoryId?: string }>;
}): VocabularyBankRecord[] {
  const nonEmptyBanks = publishedBanks.filter(
    (b) => b.status === 'PUBLISHED' && countWordsInBank(b) > 0,
  );
  if (nonEmptyBanks.length === 0) return [];

  const activeSubIds = new Set<string>();
  const activeCatIds = new Set<string>();
  const activeRoutes = new Set<string>();

  // 1. Merge API started courses + localStorage started courses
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

  // 2. Reading progress sub-categories
  for (const rp of readingProgress) {
    if (rp.subCategoryId) activeSubIds.add(rp.subCategoryId);
  }

  // 3. Alphabet progress categories/courses (API + localStorage)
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

  // 4. Resolve activeSubIds & activeRoutes -> activeCatIds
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

const VOCAB_SYNC_CHANNEL = 'knowmili-vocab-bank-sync';
const VOCAB_SYNC_STORAGE_KEY = 'knowmili_vocab_bank_updated_at';
const VOCAB_SYNC_EVENT = 'knowmili:vocab-bank-updated';

export function broadcastVocabularyUpdate(): void {
  const payload = { updatedAt: Date.now() };
  try {
    localStorage.setItem(VOCAB_SYNC_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(VOCAB_SYNC_CHANNEL);
      ch.postMessage(payload);
      ch.close();
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VOCAB_SYNC_EVENT, { detail: payload }));
  }
}

export function subscribeVocabularyUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(VOCAB_SYNC_CHANNEL);
      ch.onmessage = () => onUpdate();
    }
  } catch {
    ch = null;
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === VOCAB_SYNC_STORAGE_KEY) onUpdate();
  };
  const onCustom = () => onUpdate();

  window.addEventListener('storage', onStorage);
  window.addEventListener(VOCAB_SYNC_EVENT, onCustom);

  return () => {
    if (ch) ch.close();
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(VOCAB_SYNC_EVENT, onCustom);
  };
}
