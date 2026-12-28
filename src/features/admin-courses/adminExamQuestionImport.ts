export type QuestionStructure =
  | 'MULTIPLE_CHOICE'
  | 'LISTENING'
  | 'SENTENCE_BUILDER'
  | 'FILL_BLANK'
  | 'MATCHING_PAIRS'
  | 'TRUE_FALSE'
  | 'WRITING'
  | 'SPOKEN';

export interface MatchingPair {
  left: string;
  right: string;
}

export interface ImportedExamQuestion {
  id: string;
  structure: QuestionStructure;
  prompt: string;
  japaneseText?: string;
  audioText?: string;
  imageDataUrl?: string;
  options: string[];
  correctOptionIndex: number;
  wordTiles: string[];
  correctSentenceOrder: string[];
  pairs: MatchingPair[];
  correctBoolean: boolean;
  explanation?: string;
  explanationFontSize?: number;
  modelAnswer?: string;
  wordLimit?: number;
  spokenStimulus?: 'LISTENING' | 'IMAGE';
  theory?: unknown;
}

export interface ExamQuestionImportResult {
  questions: ImportedExamQuestion[];
  errors: string[];
}

const STRUCTURES: QuestionStructure[] = [
  'MULTIPLE_CHOICE',
  'LISTENING',
  'SENTENCE_BUILDER',
  'FILL_BLANK',
  'MATCHING_PAIRS',
  'TRUE_FALSE',
  'WRITING',
  'SPOKEN',
];

const STRUCTURE_ALIASES: Record<string, QuestionStructure> = {
  MULTIPLE_CHOICE: 'MULTIPLE_CHOICE',
  MULTIPLECHOICE: 'MULTIPLE_CHOICE',
  CHOICE: 'MULTIPLE_CHOICE',
  GRAMMAR: 'MULTIPLE_CHOICE',
  MCQ: 'MULTIPLE_CHOICE',
  LISTENING: 'LISTENING',
  AUDIO: 'LISTENING',
  SENTENCE_BUILDER: 'SENTENCE_BUILDER',
  SENTENCEBUILDER: 'SENTENCE_BUILDER',
  WORD_TILES: 'SENTENCE_BUILDER',
  WORDTILES: 'SENTENCE_BUILDER',
  TILES: 'SENTENCE_BUILDER',
  FILL_BLANK: 'FILL_BLANK',
  FILLBLANK: 'FILL_BLANK',
  FILL_IN_THE_BLANK: 'FILL_BLANK',
  MATCHING_PAIRS: 'MATCHING_PAIRS',
  MATCHINGPAIRS: 'MATCHING_PAIRS',
  MATCH_PAIRS: 'MATCHING_PAIRS',
  MATCHPAIRS: 'MATCHING_PAIRS',
  MATCHING: 'MATCHING_PAIRS',
  MATCH: 'MATCHING_PAIRS',
  TRUE_FALSE: 'TRUE_FALSE',
  TRUEFALSE: 'TRUE_FALSE',
  BOOLEAN: 'TRUE_FALSE',
  WRITING: 'WRITING',
  WRITE: 'WRITING',
  PARAGRAPH: 'WRITING',
  SPOKEN: 'SPOKEN',
  SPEAKING: 'SPOKEN',
  SPOKEN_PARAGRAPH: 'SPOKEN',
};

export const SAMPLE_EXAM_QUESTIONS_JSON = {
  questions: [
    {
      structure: 'MULTIPLE_CHOICE',
      prompt: 'Choose the correct particle for this sentence',
      japaneseText: 'わたし（　）学生です。',
      options: ['は', 'を', 'に', 'で'],
      correctAnswer: 'は',
      explanation: 'は marks the topic of the sentence.',
      explanationFontSize: 14,
    },
    {
      structure: 'LISTENING',
      prompt: 'Listen and select what you hear',
      audioText: 'おはようございます',
      options: ['Good morning', 'Good evening', 'Thank you', 'Goodbye'],
      correctAnswer: 'Good morning',
      explanation: 'おはようございます means good morning.',
    },
    {
      structure: 'FILL_BLANK',
      prompt: 'Complete the sentence',
      japaneseText: 'これ（　）ほんです。',
      options: ['は', 'を', 'が', 'も'],
      correctOptionIndex: 0,
      explanation: 'は marks これ as the topic.',
    },
    {
      structure: 'SENTENCE_BUILDER',
      prompt: 'Arrange the tiles to make a correct sentence',
      correctSentenceOrder: ['わたし', 'は', '学生', 'です'],
      distractors: ['を', '先生'],
      explanation: 'わたしは学生です means I am a student.',
    },
    {
      structure: 'MATCHING_PAIRS',
      prompt: 'Match each Japanese word with its meaning',
      pairs: [
        { left: '水', right: 'Water' },
        { left: '本', right: 'Book' },
        { left: '学校', right: 'School' },
      ],
      explanation: 'These are common N5 nouns.',
    },
    {
      structure: 'TRUE_FALSE',
      prompt: '「ありがとう」 means thank you.',
      correctAnswer: true,
      explanation: 'ありがとう is the casual way to say thank you.',
    },
  ],
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function localizedParts(value: unknown): { en: string; ja: string; text: string } {
  const rec = asRecord(value);
  if (!rec) return { en: '', ja: '', text: '' };
  return {
    en: typeof rec.en === 'string' ? rec.en.trim() : typeof rec.english === 'string' ? rec.english.trim() : '',
    ja:
      typeof rec.ja === 'string'
        ? rec.ja.trim()
        : typeof rec.japanese === 'string'
          ? rec.japanese.trim()
          : typeof rec.jp === 'string'
            ? rec.jp.trim()
            : '',
    text:
      typeof rec.text === 'string'
        ? rec.text.trim()
        : typeof rec.label === 'string'
          ? rec.label.trim()
          : typeof rec.value === 'string'
            ? rec.value.trim()
            : '',
  };
}

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const parts = localizedParts(value);
  return parts.en || parts.ja || parts.text;
}

function bilingualLabel(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  const parts = localizedParts(value);
  if (parts.ja && parts.en && parts.ja !== parts.en) return `${parts.ja} (${parts.en})`;
  return parts.ja || parts.en || parts.text;
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => bilingualLabel(item) || asString(item)).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

interface ParsedOption {
  id: string;
  label: string;
}

function parseOptions(value: unknown): ParsedOption[] {
  if (!Array.isArray(value)) {
    return asStringList(value).map((label, index) => ({ id: `option${index + 1}`, label }));
  }
  return value
    .map((item, index) => {
      const rec = asRecord(item);
      const label = bilingualLabel(item) || asString(item);
      return {
        id: rec ? asString(rec.id) || `option${index + 1}` : `option${index + 1}`,
        label,
      };
    })
    .filter((option) => option.label);
}

function tileText(value: unknown): string {
  const rec = asRecord(value);
  if (!rec) return asString(value);
  return asString(rec.text) || bilingualLabel(value);
}

function resolveTileData(raw: Record<string, unknown>): { order: string[]; tiles: string[] } {
  const sourceTiles = Array.isArray(raw.tiles)
    ? raw.tiles
    : Array.isArray(raw.wordTiles)
      ? raw.wordTiles
      : typeof raw.tiles === 'string'
        ? asStringList(raw.tiles)
        : [];
  const tiles = sourceTiles.map((item) => tileText(item)).filter(Boolean);
  const idToText = new Map<string, string>();
  sourceTiles.forEach((item) => {
    const rec = asRecord(item);
    const text = tileText(item);
    const id = rec ? asString(rec.id) : '';
    if (id && text) idToText.set(id, text);
  });

  const orderSource =
    raw.correctSentenceOrder ?? raw.correctOrder ?? raw.sentence ?? (idToText.size > 0 ? raw.correctAnswer : undefined);
  const orderItems = Array.isArray(orderSource)
    ? orderSource.map((item) => asString(item) || tileText(item)).filter(Boolean)
    : asStringList(orderSource);
  const mapped = orderItems.map((item) => idToText.get(item) || item).filter(Boolean);
  return { order: mapped.length > 0 ? mapped : tiles, tiles };
}

function resolveStructure(raw: Record<string, unknown>): QuestionStructure | null {
  const value = asString(raw.structure ?? raw.type ?? raw.questionType ?? raw.kind)
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (!value) return 'MULTIPLE_CHOICE';
  return STRUCTURE_ALIASES[value] ?? (STRUCTURES.includes(value as QuestionStructure) ? (value as QuestionStructure) : null);
}

function resolveCorrectIndex(options: ParsedOption[], raw: Record<string, unknown>): number | null {
  if (typeof raw.correctOptionIndex === 'number' && Number.isInteger(raw.correctOptionIndex)) {
    return raw.correctOptionIndex >= 0 && raw.correctOptionIndex < options.length
      ? raw.correctOptionIndex
      : null;
  }

  const answer = raw.correctAnswer ?? raw.correct ?? raw.answer ?? raw.correctOption;
  if (typeof answer === 'number' && Number.isInteger(answer)) {
    if (answer >= 0 && answer < options.length) return answer;
    if (answer >= 1 && answer <= options.length) return answer - 1;
    return null;
  }

  const answerText = asString(answer);
  if (!answerText) return null;
  const byId = options.findIndex((option) => option.id === answerText);
  if (byId >= 0) return byId;
  const optionNumber = /^option(\d+)$/i.exec(answerText);
  if (optionNumber) {
    const index = Number(optionNumber[1]) - 1;
    if (index >= 0 && index < options.length) return index;
  }
  const exact = options.findIndex((option) => option.label === answerText);
  if (exact >= 0) return exact;
  const lowered = answerText.toLowerCase();
  const loose = options.findIndex(
    (option) =>
      option.label.toLowerCase() === lowered ||
      option.label.toLowerCase().includes(`(${lowered})`) ||
      option.id.toLowerCase() === lowered,
  );
  return loose >= 0 ? loose : null;
}

function booleanFromText(value: string): boolean | null {
  const text = value.toLowerCase();
  if (['true', 'yes', '1', 'correct', '正しい', '正しい（ただしい）'].includes(text)) return true;
  if (['false', 'no', '0', 'incorrect', '誤り', '誤り（あやまり）'].includes(text)) return false;
  if (text.includes('true') || text.includes('正しい')) return true;
  if (text.includes('false') || text.includes('誤り')) return false;
  return null;
}

function resolveBoolean(raw: Record<string, unknown>, options: ParsedOption[]): boolean | null {
  const value = raw.correctBoolean ?? raw.correctAnswer ?? raw.correct ?? raw.answer;
  if (typeof value === 'boolean') return value;
  const direct = booleanFromText(asString(value));
  if (direct !== null) return direct;
  const index = resolveCorrectIndex(options, raw);
  if (index === null) return null;
  return booleanFromText(options[index]?.label ?? '');
}

function resolvePairs(raw: Record<string, unknown>): MatchingPair[] {
  const source = raw.pairs ?? raw.matchingPairs ?? raw.matches;
  if (Array.isArray(source) && source.length > 0) {
    return source
      .map((item) => {
        if (Array.isArray(item) && item.length >= 2) {
          return { left: bilingualLabel(item[0]) || asString(item[0]), right: bilingualLabel(item[1]) || asString(item[1]) };
        }
        const row = asRecord(item);
        if (!row) return { left: '', right: '' };
        return {
          left: bilingualLabel(row.leftText ?? row.left ?? row.japanese ?? row.prompt ?? row.key) || asString(row.leftText ?? row.left),
          right:
            bilingualLabel(row.rightText ?? row.right ?? row.meaning ?? row.answer ?? row.value) ||
            asString(row.rightText ?? row.right),
        };
      })
      .filter((pair) => pair.left && pair.right);
  }

  const leftItems = Array.isArray(raw.leftItems) ? raw.leftItems : [];
  const rightItems = Array.isArray(raw.rightItems) ? raw.rightItems : [];
  const answers = Array.isArray(raw.correctAnswer) ? raw.correctAnswer : [];
  if (leftItems.length === 0 || rightItems.length === 0) return [];
  const rightById = new Map<string, string>();
  rightItems.forEach((item) => {
    const rec = asRecord(item);
    const id = rec ? asString(rec.id) : '';
    const text = bilingualLabel(item) || asString(item);
    if (id && text) rightById.set(id, text);
  });
  return answers
    .map((item) => {
      const row = asRecord(item);
      if (!row) return { left: '', right: '' };
      const leftId = asString(row.leftId);
      const rightId = asString(row.rightId);
      const leftItem = leftItems.find((entry) => asString(asRecord(entry)?.id) === leftId);
      return {
        left: bilingualLabel(leftItem) || asString(leftItem),
        right: rightById.get(rightId) || '',
      };
    })
    .filter((pair) => pair.left && pair.right);
}

function shuffleTiles(tiles: string[]): string[] {
  const next = [...tiles];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = next[i];
    next[i] = next[j] ?? '';
    next[j] = tmp ?? '';
  }
  if (next.length > 1 && next.every((value, index) => value === tiles[index])) {
    const first = next.shift();
    if (first !== undefined) next.push(first);
  }
  return next;
}

function extractQuestionList(parsed: unknown): unknown[] | null {
  if (Array.isArray(parsed)) return parsed;
  const root = asRecord(parsed);
  if (!root) return null;
  if (Array.isArray(root.questions)) return root.questions;
  if (Array.isArray(root.items)) return root.items;
  if (Array.isArray(root.data)) return root.data;
  return null;
}

export function parseExamQuestionsJson(text: string): ExamQuestionImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { questions: [], errors: ['This JSON is not valid.'] };
  }

  const list = extractQuestionList(parsed);
  if (!list) {
    return {
      questions: [],
      errors: ['JSON must be an array of questions, or an object with a questions array.'],
    };
  }
  if (list.length === 0) {
    return { questions: [], errors: ['The JSON does not contain any questions.'] };
  }
  if (list.length > 500) {
    return { questions: [], errors: ['Import up to 500 questions at once.'] };
  }

  const questions: ImportedExamQuestion[] = [];
  const errors: string[] = [];
  const stamp = Date.now();

  list.forEach((item, index) => {
    const label = `Question ${index + 1}`;
    const raw = asRecord(item);
    if (!raw) {
      errors.push(`${label}: each item must be a JSON object.`);
      return;
    }

    const structure = resolveStructure(raw);
    if (!structure) {
      errors.push(`${label}: unknown question type "${asString(raw.structure ?? raw.type)}".`);
      return;
    }

    const promptSource = raw.prompt ?? raw.questionPrompt ?? raw.question ?? raw.title;
    const prompt = asString(promptSource) || bilingualLabel(promptSource);
    if (!prompt) {
      errors.push(`${label}: prompt is required.`);
      return;
    }

    const parsedOptions = parseOptions(raw.options ?? raw.answers ?? raw.choices);
    const options = parsedOptions.map((option) => option.label);
    const tileData = resolveTileData(raw);
    const distractors = asStringList(raw.distractors ?? raw.extraTiles);
    const pairs = resolvePairs(raw);
    const explanation = asString(raw.explanation ?? raw.answerExplanation ?? raw.reason);
    const explanationFontSize = Math.min(
      40,
      Math.max(10, Number(raw.explanationFontSize ?? raw.userFontSize) || 14),
    );
    const promptParts = localizedParts(promptSource);
    const displayParts = localizedParts(raw.displayText);
    const japaneseText =
      asString(raw.japaneseText ?? raw.japanese ?? raw.sentenceText) ||
      displayParts.ja ||
      (promptParts.ja && promptParts.ja !== prompt ? promptParts.ja : '');
    const audioText =
      asString(raw.audioText ?? raw.audio ?? raw.audioTtsText) ||
      localizedParts(raw.audioScript).ja ||
      localizedParts(raw.audioScript).en;

    let correctOptionIndex = 0;
    let correctBoolean = true;
    let wordTiles = tileData.tiles;
    let sentenceOrder = tileData.order;

    if (structure === 'MULTIPLE_CHOICE' || structure === 'LISTENING' || structure === 'FILL_BLANK') {
      if (options.length < 2) {
        errors.push(`${label}: add at least 2 answer options.`);
        return;
      }
      const resolved = resolveCorrectIndex(parsedOptions, raw);
      if (resolved === null) {
        errors.push(`${label}: correct answer is missing or does not match an option.`);
        return;
      }
      correctOptionIndex = resolved;
      if (structure === 'LISTENING' && !audioText && !japaneseText) {
        errors.push(`${label}: listening questions need audioText.`);
        return;
      }
    }

    if (structure === 'SENTENCE_BUILDER') {
      if (sentenceOrder.length < 2) {
        errors.push(`${label}: sentence builder questions need the correct word order.`);
        return;
      }
      if (wordTiles.length === 0) {
        wordTiles = shuffleTiles([...sentenceOrder, ...distractors]);
      }
    }

    if (structure === 'MATCHING_PAIRS' && pairs.length < 2) {
      errors.push(`${label}: matching questions need at least 2 complete pairs.`);
      return;
    }

    if (structure === 'TRUE_FALSE') {
      const resolved = resolveBoolean(raw, parsedOptions);
      if (resolved === null) {
        errors.push(`${label}: true/false questions need a correct answer of true or false.`);
        return;
      }
      correctBoolean = resolved;
    }

    const modelAnswer = asString(raw.modelAnswer ?? raw.sampleAnswer ?? raw.paragraphAnswer);
    const wordLimit = Number(raw.wordLimit ?? raw.maxWords);
    const paragraphQuestion = structure === 'WRITING' || structure === 'SPOKEN';
    const stimulusRaw = asString(raw.spokenStimulus ?? raw.stimulus).toUpperCase();
    const spokenStimulus =
      stimulusRaw === 'IMAGE' || stimulusRaw === 'LISTENING'
        ? (stimulusRaw as 'LISTENING' | 'IMAGE')
        : undefined;

    questions.push({
      id: asString(raw.id ?? raw.questionId) || `q-import-${stamp}-${index + 1}`,
      structure,
      prompt,
      japaneseText,
      audioText,
      imageDataUrl: asString(raw.imageDataUrl ?? raw.imageUrl ?? raw.image),
      options: paragraphQuestion ? [] : options,
      correctOptionIndex,
      wordTiles,
      correctSentenceOrder: sentenceOrder,
      pairs,
      correctBoolean,
      explanation,
      explanationFontSize,
      modelAnswer,
      wordLimit: Number.isFinite(wordLimit) && wordLimit > 0 ? Math.max(1, wordLimit) : paragraphQuestion ? 120 : undefined,
      spokenStimulus,
      theory: raw.theory,
    });
  });

  if (errors.length > 0) {
    return { questions: [], errors };
  }
  return { questions, errors: [] };
}

export function downloadSampleExamQuestionsJson() {
  const blob = new Blob([JSON.stringify(SAMPLE_EXAM_QUESTIONS_JSON, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'knowmili-exam-questions-sample.json';
  link.click();
  URL.revokeObjectURL(url);
}
