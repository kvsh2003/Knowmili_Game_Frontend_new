import {
  createEmptyCompoundWord,
  createEmptyKanjiEntry,
  type KanjiChapterGroup,
  type KanjiCharacterEntry,
  type KanjiCompoundWord,
  type KanjiReadingUsageType,
} from './kanjiBankShared';

export interface ImportedKanjiBank {
  title: string;
  description: string;
  ttsLocale: string;
  accentColor: string;
  status?: 'PUBLISHED' | 'DRAFT';
  chapters: KanjiChapterGroup[];
}

export interface KanjiJsonImportResult {
  bank: ImportedKanjiBank | null;
  errors: string[];
}

export const SAMPLE_KANJI_JSON = {
  title: 'Japanese Language N5 — Kanji Master Bank',
  description: 'Imported Kanji grouped by thematic chapters.',
  ttsLocale: 'ja-JP',
  status: 'DRAFT',
  chapters: [
    {
      title: 'Numbers & Counting (数字・数え方)',
      description: 'Basic numerals and counters.',
      kanjiList: [
        {
          character: '一',
          meaning: 'One',
          onyomi: 'イチ',
          kunyomi: 'ひと.つ',
          strokeCount: 1,
          radical: '一',
          radicalMeaning: 'One',
          levelTag: 'N5',
          mnemonic: 'One horizontal stroke.',
          compounds: [{ word: '一人', reading: 'ひとり', meaning: 'One person', readingType: 'Kunyomi' }],
          exampleSentence: 'りんごが 一つ あります。',
          exampleReading: 'りんごが ひとつ あります。',
          exampleMeaning: 'There is one apple.',
        },
        {
          character: '日',
          meaning: 'Sun / Day',
          onyomi: 'ニチ / ジツ',
          kunyomi: 'ひ / か',
          strokeCount: 4,
          radical: '日',
          radicalMeaning: 'Sun / Day',
          levelTag: 'N5',
          compounds: [{ word: '日本', reading: 'にほん', meaning: 'Japan', readingType: 'Onyomi' }],
          exampleSentence: '今日は いい 天気 です。',
          exampleReading: 'きょうは いい てんき です。',
          exampleMeaning: 'The weather is nice today.',
        },
      ],
    },
  ],
};

function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const record = asRecord(value);
  if (!record) return '';
  return (
    asText(record.en) ||
    asText(record.ja) ||
    asText(record.si) ||
    asText(record.text) ||
    asText(record.value) ||
    asText(record.meaning)
  );
}

function asNumber(value: unknown, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number.parseInt(asText(value), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function unwrapKanjiPayload(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) {
    return { kanji: raw };
  }
  const record = asRecord(raw);
  if (!record) return null;
  return (
    asRecord(record.bank) ||
    asRecord(record.kanjiBank) ||
    asRecord(record.kanjiBankRecord) ||
    record
  );
}

function readingTypeOf(value: unknown): KanjiReadingUsageType {
  const text = asText(value).toLowerCase();
  if (text.includes('kun')) return 'Kunyomi';
  if (text.includes('special')) return 'Special';
  return 'Onyomi';
}

function normalizeCompound(raw: unknown): KanjiCompoundWord | null {
  const record = asRecord(raw);
  if (!record) {
    const word = asText(raw);
    if (!word) return null;
    return { ...createEmptyCompoundWord('Onyomi'), id: uid('cmp'), word };
  }
  const word = asText(record.word) || asText(record.compound) || asText(record.jukugo) || asText(record.kanji);
  const reading = asText(record.reading) || asText(record.kana) || asText(record.furigana);
  const meaning = asText(record.meaning) || asText(record.english) || asText(record.translation);
  if (!word && !reading && !meaning) return null;
  return {
    id: asText(record.id) || uid('cmp'),
    word,
    reading,
    meaning,
    readingType: readingTypeOf(record.readingType || record.type),
  };
}

function normalizeKanji(raw: unknown, fallbackLevel = 'N5'): KanjiCharacterEntry | null {
  const record = asRecord(raw);
  if (!record) {
    const character = asText(raw);
    if (!character) return null;
    return { ...createEmptyKanjiEntry(fallbackLevel), id: uid('kj'), character };
  }

  const character =
    asText(record.character) ||
    asText(record.kanji) ||
    asText(record.char) ||
    asText(record.glyph);
  const meaning = asText(record.meaning) || asText(record.english) || asText(record.translation);
  if (!character && !meaning) return null;

  const compoundsSource = Array.isArray(record.compounds)
    ? record.compounds
    : Array.isArray(record.jukugo)
      ? record.jukugo
      : Array.isArray(record.words)
        ? record.words
        : [];
  const compounds = compoundsSource
    .map((item) => normalizeCompound(item))
    .filter((item): item is KanjiCompoundWord => Boolean(item));

  return {
    id: asText(record.id) || uid('kj'),
    character,
    meaning,
    onyomi: asText(record.onyomi) || asText(record.onYomi) || asText(record.on),
    kunyomi: asText(record.kunyomi) || asText(record.kunYomi) || asText(record.kun),
    strokeCount: Math.max(1, asNumber(record.strokeCount ?? record.strokes, 1)),
    radical: asText(record.radical) || asText(record.bushu),
    radicalMeaning: asText(record.radicalMeaning) || asText(record.radicalName),
    levelTag: asText(record.levelTag) || asText(record.level) || fallbackLevel,
    mnemonic: asText(record.mnemonic) || asText(record.hint),
    strokeOrderHint: asText(record.strokeOrderHint) || asText(record.strokeHint),
    compounds: compounds.length > 0 ? compounds : [createEmptyCompoundWord('Onyomi')],
    exampleSentence:
      asText(record.exampleSentence) || asText(record.example) || asText(record.sentence),
    exampleReading: asText(record.exampleReading) || asText(record.exampleKana),
    exampleMeaning: asText(record.exampleMeaning) || asText(record.exampleTranslation),
  };
}

function normalizeChapter(raw: unknown, fallbackLevel = 'N5'): KanjiChapterGroup | null {
  const record = asRecord(raw);
  if (!record) return null;
  const listSource = Array.isArray(record.kanjiList)
    ? record.kanjiList
    : Array.isArray(record.kanji)
      ? record.kanji
      : Array.isArray(record.characters)
        ? record.characters
        : Array.isArray(record.entries)
          ? record.entries
          : [];
  const kanjiList = listSource
    .map((item) => normalizeKanji(item, fallbackLevel))
    .filter((item): item is KanjiCharacterEntry => Boolean(item));
  if (kanjiList.length === 0) return null;
  return {
    id: asText(record.id) || uid('ch'),
    title: asText(record.title) || asText(record.name) || asText(record.chapterTitle) || 'Kanji Chapter',
    description: asText(record.description) || asText(record.summary),
    accentColor: asText(record.accentColor) || '#7C3AED',
    levelBadge: asText(record.levelBadge) || asText(record.badge) || fallbackLevel,
    kanjiList,
  };
}

function chaptersFromKanjiList(list: unknown[], fallbackLevel = 'N5'): KanjiChapterGroup[] {
  const groups = new Map<string, KanjiCharacterEntry[]>();
  for (const item of list) {
    const record = asRecord(item);
    const entry = normalizeKanji(item, fallbackLevel);
    if (!entry) continue;
    const chapterTitle =
      (record && (asText(record.chapter) || asText(record.chapterTitle) || asText(record.group))) ||
      'Imported Kanji';
    if (!groups.has(chapterTitle)) groups.set(chapterTitle, []);
    groups.get(chapterTitle)!.push(entry);
  }
  return [...groups.entries()].map(([title, kanjiList]) => ({
    id: uid('ch'),
    title,
    description: '',
    accentColor: '#7C3AED',
    levelBadge: fallbackLevel,
    kanjiList,
  }));
}

function countImportedKanji(chapters: KanjiChapterGroup[]) {
  return chapters.reduce(
    (sum, chapter) => sum + chapter.kanjiList.filter((entry) => entry.character.trim()).length,
    0,
  );
}

export function parseKanjiJson(text: string): KanjiJsonImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { bank: null, errors: ['JSON is not valid.'] };
  }

  const payload = unwrapKanjiPayload(parsed);
  if (!payload) {
    return {
      bank: null,
      errors: ['JSON must be a Kanji bank object, a Kanji list, or { "chapters": [ ... ] }.'],
    };
  }

  const fallbackLevel = asText(payload.levelTag) || asText(payload.level) || 'N5';
  const chaptersSource = Array.isArray(payload.chapters)
    ? payload.chapters
    : Array.isArray(payload.units)
      ? payload.units
      : Array.isArray(payload.sections)
        ? payload.sections
        : [];
  let chapters = chaptersSource
    .map((chapter) => normalizeChapter(chapter, fallbackLevel))
    .filter((chapter): chapter is KanjiChapterGroup => Boolean(chapter));

  if (chapters.length === 0) {
    const list = Array.isArray(payload.kanjiList)
      ? payload.kanjiList
      : Array.isArray(payload.kanji)
        ? payload.kanji
        : Array.isArray(payload.characters)
          ? payload.characters
          : Array.isArray(payload.entries)
            ? payload.entries
            : Array.isArray(payload.items)
              ? payload.items
              : [];
    chapters = chaptersFromKanjiList(list, fallbackLevel);
  }

  const errors: string[] = [];
  if (chapters.length === 0 || countImportedKanji(chapters) === 0) {
    errors.push('Add chapters with Kanji, or a kanji/characters list.');
  }

  const statusText = asText(payload.status).toUpperCase();
  const status = statusText === 'PUBLISHED' || statusText === 'DRAFT' ? statusText : undefined;

  if (errors.length > 0) return { bank: null, errors };

  return {
    bank: {
      title: asText(payload.title) || asText(payload.name) || asText(payload.bankTitle),
      description: asText(payload.description) || asText(payload.summary),
      ttsLocale: asText(payload.ttsLocale) || asText(payload.locale) || 'ja-JP',
      accentColor: asText(payload.accentColor) || '#7C3AED',
      status,
      chapters,
    },
    errors: [],
  };
}

export function downloadSampleKanjiJson() {
  const blob = new Blob([JSON.stringify(SAMPLE_KANJI_JSON, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'knowmili-kanji-sample.json';
  link.click();
  URL.revokeObjectURL(url);
}

export function countKanjiInImportedBank(bank: ImportedKanjiBank) {
  return countImportedKanji(bank.chapters ?? []);
}
