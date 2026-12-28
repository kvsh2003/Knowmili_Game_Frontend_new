import {
  createDefaultColumns,
  type VocabularyBankRecord,
  type VocabularyColumnDef,
  type VocabularyGridRow,
  type VocabularySubTopicTable,
  type VocabularyTopicGroup,
} from './vocabularyBankShared';

export interface ImportedVocabularyBank {
  title: string;
  description: string;
  ttsLocale: string;
  status?: 'PUBLISHED' | 'DRAFT';
  topics: VocabularyTopicGroup[];
}

export interface VocabularyJsonImportResult {
  bank: ImportedVocabularyBank | null;
  errors: string[];
}

export const SAMPLE_VOCABULARY_JSON = {
  title: 'Japanese Language N5 — Vocabulary Master Bank',
  description: 'Imported vocabulary grouped by topic and sub-topic.',
  ttsLocale: 'ja-JP',
  status: 'DRAFT',
  topics: [
    {
      title: 'Nouns (名詞)',
      defaultWordType: 'Noun',
      tables: [
        {
          subTopicTitle: 'People & Family',
          rows: [
            {
              word: 'わたし',
              reading: 'watashi',
              meaning: 'I / Me',
              wordType: 'Noun',
              example: 'わたしは がくせい です。',
            },
            {
              word: 'せんせい',
              reading: 'sensei',
              meaning: 'Teacher',
              wordType: 'Noun',
              example: 'たなかさんは にほんごの せんせい です。',
            },
          ],
        },
      ],
    },
    {
      title: 'Verbs (動詞)',
      defaultWordType: 'Verb',
      tables: [
        {
          subTopicTitle: 'Daily Action Verbs',
          rows: [
            {
              word: 'たべる',
              reading: 'taberu',
              meaning: 'to eat',
              wordType: 'Verb',
              example: 'あさごはんを たべます。',
            },
          ],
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

function unwrapVocabularyPayload(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) {
    return { words: raw };
  }
  const record = asRecord(raw);
  if (!record) return null;
  return (
    asRecord(record.bank) ||
    asRecord(record.vocabularyBank) ||
    asRecord(record.vocab) ||
    asRecord(record.vocabularyBankRecord) ||
    record
  );
}

function wordFromRecord(record: Record<string, unknown>) {
  return {
    word:
      asText(record.word) ||
      asText(record.japanese) ||
      asText(record.kanji) ||
      asText(record.term) ||
      asText(record.script) ||
      asText(record.dictionaryForm),
    reading:
      asText(record.reading) ||
      asText(record.romaji) ||
      asText(record.furigana) ||
      asText(record.pronunciation),
    meaning:
      asText(record.meaning) ||
      asText(record.english) ||
      asText(record.translation) ||
      asText(record.sinhala),
    wordType:
      asText(record.wordType) ||
      asText(record.type) ||
      asText(record.partOfSpeech) ||
      asText(record.pos) ||
      'Noun',
    example:
      asText(record.example) ||
      asText(record.exampleSentence) ||
      asText(record.sentence),
    masu: asText(record.masu) || asText(record.politeForm) || asText(record.masuForm),
    topic: asText(record.topic) || asText(record.topicTitle) || asText(record.group),
    subTopic:
      asText(record.subTopic) ||
      asText(record.subTopicTitle) ||
      asText(record.table) ||
      asText(record.section),
  };
}

function columnsForWordType(defaultWordType: string): VocabularyColumnDef[] {
  return createDefaultColumns(defaultWordType).map((column, index) => ({
    ...column,
    id: `col-${index + 1}-${uid('imp')}`,
  }));
}

function rowFromWord(
  word: ReturnType<typeof wordFromRecord>,
  columns: VocabularyColumnDef[],
): VocabularyGridRow {
  const cells: Record<string, string> = {};
  for (const column of columns) {
    if (column.kind === 'word') cells[column.id] = word.word;
    else if (column.kind === 'reading') cells[column.id] = word.reading;
    else if (column.kind === 'meaning') cells[column.id] = word.meaning;
    else if (column.kind === 'word_type') cells[column.id] = word.wordType;
    else if (column.kind === 'example') cells[column.id] = word.example;
    else if (column.label.toLowerCase().includes('ます') || column.label.toLowerCase().includes('polite')) {
      cells[column.id] = word.masu;
    } else {
      cells[column.id] = '';
    }
  }
  return {
    id: uid('row'),
    wordType: word.wordType,
    cells,
  };
}

function normalizeColumns(raw: unknown, defaultWordType: string): VocabularyColumnDef[] {
  if (!Array.isArray(raw) || raw.length === 0) return columnsForWordType(defaultWordType);
  return raw
    .map((item, index) => {
      const record = asRecord(item);
      if (!record) return null;
      const label = asText(record.label) || asText(record.title) || `Column ${index + 1}`;
      const kindRaw = asText(record.kind).toLowerCase();
      const kind =
        kindRaw === 'word' ||
        kindRaw === 'reading' ||
        kindRaw === 'meaning' ||
        kindRaw === 'word_type' ||
        kindRaw === 'example' ||
        kindRaw === 'text'
          ? kindRaw
          : index === 0
            ? 'word'
            : 'text';
      return {
        id: asText(record.id) || uid('col'),
        label,
        kind,
        speakable: record.speakable !== false && (kind === 'word' || kind === 'example' || kind === 'text'),
      } satisfies VocabularyColumnDef;
    })
    .filter((column): column is VocabularyColumnDef => Boolean(column));
}

function normalizeRow(
  raw: unknown,
  columns: VocabularyColumnDef[],
  defaultWordType: string,
): VocabularyGridRow | null {
  const record = asRecord(raw);
  if (!record) {
    const word = asText(raw);
    if (!word) return null;
    return rowFromWord(
      {
        word,
        reading: '',
        meaning: '',
        wordType: defaultWordType,
        example: '',
        masu: '',
        topic: '',
        subTopic: '',
      },
      columns,
    );
  }

  const cellsRecord = asRecord(record.cells);
  if (cellsRecord) {
    const cells: Record<string, string> = {};
    for (const column of columns) {
      cells[column.id] = asText(cellsRecord[column.id]) || asText(cellsRecord[column.label]);
    }
    const wordType = asText(record.wordType) || cells[columns.find((c) => c.kind === 'word_type')?.id ?? ''] || defaultWordType;
    return {
      id: asText(record.id) || uid('row'),
      wordType,
      pronunciationOverride: asText(record.pronunciationOverride) || undefined,
      cells,
    };
  }

  const word = wordFromRecord(record);
  if (!word.word && !word.meaning && !word.reading) return null;
  return rowFromWord({ ...word, wordType: word.wordType || defaultWordType }, columns);
}

function normalizeTable(raw: unknown, defaultWordType: string): VocabularySubTopicTable | null {
  const record = asRecord(raw);
  if (!record) return null;
  const columns = normalizeColumns(record.columns, defaultWordType);
  const rowsSource = Array.isArray(record.rows)
    ? record.rows
    : Array.isArray(record.words)
      ? record.words
      : Array.isArray(record.vocabulary)
        ? record.vocabulary
        : [];
  const rows = rowsSource
    .map((row) => normalizeRow(row, columns, defaultWordType))
    .filter((row): row is VocabularyGridRow => Boolean(row));
  if (rows.length === 0) return null;
  return {
    id: asText(record.id) || uid('tbl'),
    subTopicTitle:
      asText(record.subTopicTitle) || asText(record.title) || asText(record.name) || 'Vocabulary Set',
    subtitle: asText(record.subtitle) || asText(record.description),
    columns,
    rows,
  };
}

function normalizeTopic(raw: unknown): VocabularyTopicGroup | null {
  const record = asRecord(raw);
  if (!record) return null;
  const defaultWordType = asText(record.defaultWordType) || asText(record.wordType) || 'Noun';
  const tablesSource = Array.isArray(record.tables)
    ? record.tables
    : Array.isArray(record.subTopics)
      ? record.subTopics
      : Array.isArray(record.sections)
        ? record.sections
        : [];
  let tables = tablesSource
    .map((table) => normalizeTable(table, defaultWordType))
    .filter((table): table is VocabularySubTopicTable => Boolean(table));

  if (tables.length === 0) {
    const fallbackTable = normalizeTable(
      {
        subTopicTitle: asText(record.subTopicTitle) || 'Core Vocabulary Set',
        rows: record.rows ?? record.words ?? record.vocabulary,
        columns: record.columns,
      },
      defaultWordType,
    );
    if (fallbackTable) tables = [fallbackTable];
  }

  if (tables.length === 0) return null;
  return {
    id: asText(record.id) || uid('topic'),
    title: asText(record.title) || asText(record.name) || `${defaultWordType}s`,
    description: asText(record.description),
    defaultWordType,
    accentColor: asText(record.accentColor) || '#0B5FFF',
    tables,
  };
}

function topicsFromWords(words: unknown[]): VocabularyTopicGroup[] {
  const groups = new Map<string, Map<string, ReturnType<typeof wordFromRecord>[]>>();
  for (const item of words) {
    const record = asRecord(item);
    const word = record
      ? wordFromRecord(record)
      : {
          word: asText(item),
          reading: '',
          meaning: '',
          wordType: 'Noun',
          example: '',
          masu: '',
          topic: '',
          subTopic: '',
        };
    if (!word.word && !word.meaning) continue;
    const topicTitle = word.topic || `${word.wordType || 'Noun'}s`;
    const subTopicTitle = word.subTopic || 'Core Vocabulary Set';
    if (!groups.has(topicTitle)) groups.set(topicTitle, new Map());
    const tables = groups.get(topicTitle)!;
    if (!tables.has(subTopicTitle)) tables.set(subTopicTitle, []);
    tables.get(subTopicTitle)!.push(word);
  }

  return [...groups.entries()].map(([topicTitle, tables]) => {
    const firstWord = [...tables.values()][0]?.[0];
    const defaultWordType = firstWord?.wordType || 'Noun';
    return {
      id: uid('topic'),
      title: topicTitle,
      description: '',
      defaultWordType,
      accentColor: '#0B5FFF',
      tables: [...tables.entries()].map(([subTopicTitle, tableWords]) => {
        const columns = columnsForWordType(defaultWordType);
        return {
          id: uid('tbl'),
          subTopicTitle,
          subtitle: '',
          columns,
          rows: tableWords.map((word) => rowFromWord(word, columns)),
        };
      }),
    };
  });
}

function countImportedWords(topics: VocabularyTopicGroup[]) {
  return topics.reduce(
    (sum, topic) =>
      sum +
      topic.tables.reduce(
        (tableSum, table) =>
          tableSum +
          table.rows.filter((row) =>
            table.columns.some(
              (column) => column.kind !== 'word_type' && (row.cells[column.id] ?? '').trim(),
            ),
          ).length,
        0,
      ),
    0,
  );
}

export function parseVocabularyJson(text: string): VocabularyJsonImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { bank: null, errors: ['JSON is not valid.'] };
  }

  const payload = unwrapVocabularyPayload(parsed);
  if (!payload) {
    return {
      bank: null,
      errors: ['JSON must be a vocabulary bank object, a word list, or { "topics": [ ... ] }.'],
    };
  }

  const topicsSource = Array.isArray(payload.topics)
    ? payload.topics
    : Array.isArray(payload.topicGroups)
      ? payload.topicGroups
      : [];
  let topics = topicsSource
    .map((topic) => normalizeTopic(topic))
    .filter((topic): topic is VocabularyTopicGroup => Boolean(topic));

  if (topics.length === 0) {
    const words = Array.isArray(payload.words)
      ? payload.words
      : Array.isArray(payload.vocabulary)
        ? payload.vocabulary
        : Array.isArray(payload.items)
          ? payload.items
          : Array.isArray(payload.entries)
            ? payload.entries
            : [];
    topics = topicsFromWords(words);
  }

  const errors: string[] = [];
  if (topics.length === 0 || countImportedWords(topics) === 0) {
    errors.push('Add topics with words, or a words/vocabulary list.');
  }

  const statusText = asText(payload.status).toUpperCase();
  const status = statusText === 'PUBLISHED' || statusText === 'DRAFT' ? statusText : undefined;
  const title = asText(payload.title) || asText(payload.name) || asText(payload.bankTitle);

  if (errors.length > 0) return { bank: null, errors };

  return {
    bank: {
      title,
      description: asText(payload.description) || asText(payload.summary),
      ttsLocale: asText(payload.ttsLocale) || asText(payload.locale) || 'ja-JP',
      status,
      topics,
    },
    errors: [],
  };
}

export function downloadSampleVocabularyJson() {
  const blob = new Blob([JSON.stringify(SAMPLE_VOCABULARY_JSON, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'knowmili-vocabulary-sample.json';
  link.click();
  URL.revokeObjectURL(url);
}

export function countWordsInImportedBank(bank: Pick<VocabularyBankRecord, 'topics'> | ImportedVocabularyBank) {
  return countImportedWords(bank.topics ?? []);
}
