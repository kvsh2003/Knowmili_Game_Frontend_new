import type { AlphabetCharacterItem } from '@/features/admin-courses/AdminAlphabetPracticePage';

export type AlphabetLessonStageType =
  | 'SELECT_CHARACTER'
  | 'SELECT_SOUND'
  | 'TRACE_LETTER'
  | 'SELECT_WORDS'
  | 'SNAKE_WORDS';

export const SNAKE_CORRECT_WORD_COUNT = 4;

export interface LessonWordOption {
  word: string;
  reading?: string;
  meaning: string;
}

export interface CharacterLessonArrangement {
  characterId: string;
  enabledStages: AlphabetLessonStageType[];
  xpReward: number;
  stage1Prompt: string;
  distractorCharacters: string[];
  distractorSounds: string[];
  tracingTip: string;
  correctWords: LessonWordOption[];
  distractorWords: LessonWordOption[];
  acceptedPronunciations: string[];
}

export const DEFAULT_LESSON_STAGES: ReadonlyArray<{
  type: AlphabetLessonStageType;
  stepLabel: string;
  title: string;
  description: string;
}> = [
  {
    type: 'SELECT_CHARACTER',
    stepLabel: 'Stage 1',
    title: 'Select Correct Letter',
    description: 'Observe the target letter shape and pick the matching character.',
  },
  {
    type: 'SELECT_SOUND',
    stepLabel: 'Stage 2',
    title: 'Select Correct Sound',
    description: 'Look at the letter and choose its accurate pronunciation sound.',
  },
  {
    type: 'TRACE_LETTER',
    stepLabel: 'Stage 3',
    title: 'Draw & Trace Letter',
    description: 'Draw directly over the letter guide on the writing canvas.',
  },
  {
    type: 'SELECT_WORDS',
    stepLabel: 'Stage 4',
    title: 'Select Words With Letter',
    description: 'Pick all vocabulary words that contain this target letter.',
  },
  {
    type: 'SNAKE_WORDS',
    stepLabel: 'Stage 5',
    title: 'Snake Word Game',
    description: 'Move the snake to the 4 words that contain this letter and eat them.',
  },
];

export const DEFAULT_STAGE_ORDER: AlphabetLessonStageType[] = DEFAULT_LESSON_STAGES.map(
  (s) => s.type,
);

const BUILTIN_WORD_BANK: Record<string, LessonWordOption[]> = {
  あ: [
    { word: 'あさ', reading: 'asa', meaning: 'Morning' },
    { word: 'あめ', reading: 'ame', meaning: 'Rain' },
    { word: 'あか', reading: 'aka', meaning: 'Red' },
    { word: 'あお', reading: 'ao', meaning: 'Blue' },
  ],
  い: [
    { word: 'いえ', reading: 'ie', meaning: 'House' },
    { word: 'いぬ', reading: 'inu', meaning: 'Dog' },
    { word: 'いす', reading: 'isu', meaning: 'Chair' },
    { word: 'いちご', reading: 'ichigo', meaning: 'Strawberry' },
  ],
  う: [
    { word: 'うみ', reading: 'umi', meaning: 'Sea' },
    { word: 'うた', reading: 'uta', meaning: 'Song' },
    { word: 'うえ', reading: 'ue', meaning: 'Above / Up' },
    { word: 'うし', reading: 'ushi', meaning: 'Cow' },
  ],
  え: [
    { word: 'えき', reading: 'eki', meaning: 'Station' },
    { word: 'えんぴつ', reading: 'enpitsu', meaning: 'Pencil' },
    { word: 'えほん', reading: 'ehon', meaning: 'Picture book' },
    { word: 'えいが', reading: 'eiga', meaning: 'Movie' },
  ],
  お: [
    { word: 'おちゃ', reading: 'ocha', meaning: 'Green tea' },
    { word: 'おかし', reading: 'okashi', meaning: 'Sweets / snack' },
    { word: 'おんがく', reading: 'ongaku', meaning: 'Music' },
    { word: 'おかね', reading: 'okane', meaning: 'Money' },
  ],
  か: [
    { word: 'かさ', reading: 'kasa', meaning: 'Umbrella' },
    { word: 'かわいい', reading: 'kawaii', meaning: 'Cute' },
    { word: 'かばん', reading: 'kaban', meaning: 'Bag' },
    { word: 'かみ', reading: 'kami', meaning: 'Paper' },
  ],
  き: [
    { word: 'きもち', reading: 'kimochi', meaning: 'Feeling' },
    { word: 'きっぷ', reading: 'kippu', meaning: 'Ticket' },
    { word: 'きのう', reading: 'kinou', meaning: 'Yesterday' },
    { word: 'きって', reading: 'kitte', meaning: 'Stamp' },
  ],
  く: [
    { word: 'くつ', reading: 'kutsu', meaning: 'Shoes' },
    { word: 'くるま', reading: 'kuruma', meaning: 'Car' },
    { word: 'くち', reading: 'kuchi', meaning: 'Mouth' },
    { word: 'くに', reading: 'kuni', meaning: 'Country' },
  ],
  け: [
    { word: 'けさ', reading: 'kesa', meaning: 'This morning' },
    { word: 'けしき', reading: 'keshiki', meaning: 'Scenery' },
    { word: 'けが', reading: 'kega', meaning: 'Injury' },
    { word: 'けむり', reading: 'kemuri', meaning: 'Smoke' },
  ],
  こ: [
    { word: 'こども', reading: 'kodomo', meaning: 'Child' },
    { word: 'こえ', reading: 'koe', meaning: 'Voice' },
    { word: 'こめ', reading: 'kome', meaning: 'Rice' },
    { word: 'こおり', reading: 'koori', meaning: 'Ice' },
  ],
  が: [
    { word: 'がっこう', reading: 'gakkou', meaning: 'School' },
    { word: 'がくせい', reading: 'gakusei', meaning: 'Student' },
  ],
  ぎ: [{ word: 'ぎんこう', reading: 'ginkou', meaning: 'Bank' }],
  ぐ: [{ word: 'ぐんて', reading: 'gunte', meaning: 'Work gloves' }],
  げ: [{ word: 'げんき', reading: 'genki', meaning: 'Healthy / energetic' }],
  ご: [{ word: 'ごはん', reading: 'gohan', meaning: 'Meal / rice' }],
  きゃ: [{ word: 'きゃく', reading: 'kyaku', meaning: 'Guest / customer' }],
  きゅ: [{ word: 'きゅうけい', reading: 'kyuukei', meaning: 'Break / rest' }],
  きょ: [{ word: 'きょう', reading: 'kyou', meaning: 'Today' }],
  ア: [
    { word: 'アイス', reading: 'aisu', meaning: 'Ice cream' },
    { word: 'アメリカ', reading: 'amerika', meaning: 'America' },
  ],
  イ: [
    { word: 'イス', reading: 'isu', meaning: 'Chair' },
    { word: 'イチゴ', reading: 'ichigo', meaning: 'Strawberry' },
  ],
  ウ: [{ word: 'ウール', reading: 'uuru', meaning: 'Wool' }],
  エ: [{ word: 'エアコン', reading: 'eakon', meaning: 'Air conditioner' }],
  オ: [{ word: 'オレンジ', reading: 'orenji', meaning: 'Orange' }],
};

const FALLBACK_POOL_WORDS: LessonWordOption[] = [
  { word: 'さくら', reading: 'sakura', meaning: 'Cherry blossom' },
  { word: 'にほん', reading: 'nihon', meaning: 'Japan' },
  { word: 'みず', reading: 'mizu', meaning: 'Water' },
  { word: 'ねこ', reading: 'neko', meaning: 'Cat' },
  { word: 'やま', reading: 'yama', meaning: 'Mountain' },
  { word: 'そら', reading: 'sora', meaning: 'Sky' },
];

// Single-syllable Japanese Speech-to-Text Kanji homophones frequently returned by browser STT
const STT_KANJI_HOMOPHONES: Record<string, string[]> = {
  a: ['亜', '阿', 'あ', 'ア', 'あー', 'アー', 'ah'],
  i: ['胃', '意', '異', 'い', 'イ', 'いー', 'イー', 'ee'],
  u: ['鵜', '宇', 'う', 'ウ', 'うー', 'ウー', 'oo'],
  e: ['絵', '柄', '餌', 'え', 'エ', 'えー', 'エー', 'eh'],
  o: ['尾', '緒', 'お', 'オ', 'おー', 'オー', 'oh'],
  ka: ['蚊', '課', '科', 'か', 'カ', 'かー'],
  ki: ['木', '気', '黄', 'き', 'キ', 'きー'],
  ku: ['区', '九', '苦', 'く', 'ク', 'くー'],
  ke: ['毛', '気', 'け', 'ケ', 'けー'],
  ko: ['子', '個', '弧', 'こ', 'コ', 'こー'],
  sa: ['差', 'さ', 'サ'],
  shi: ['市', '四', '詩', '死', 'し', 'シ', 'si'],
  su: ['酢', '巣', 'す', 'ス'],
  se: ['背', '瀬', 'せ', 'セ'],
  so: ['祖', 'そ', 'ソ'],
  ta: ['田', '他', 'た', 'タ'],
  chi: ['血', '地', '知', 'ち', 'チ', 'ti'],
  tsu: ['津', 'つ', 'ツ', 'tu'],
  te: ['手', 'て', 'テ'],
  to: ['戸', '都', 'と', 'ト'],
  na: ['名', '菜', 'な', 'ナ'],
  ni: ['二', '荷', 'に', 'ニ'],
  nu: ['沼', 'ぬ', 'ヌ'],
  ne: ['根', '音', 'ね', 'ネ'],
  no: ['野', 'の', 'ノ'],
  ha: ['歯', '葉', '刃', 'は', 'ハ'],
  hi: ['火', '日', '灯', 'ひ', 'ヒ'],
  fu: ['麩', '不', 'ふ', 'フ', 'hu'],
  he: ['屁', 'へ', 'ヘ'],
  ho: ['帆', '穂', 'ほ', 'ホ'],
  ma: ['間', '魔', 'ま', 'マ'],
  mi: ['身', '実', '三', 'み', 'ミ'],
  mu: ['無', 'む', 'ム'],
  me: ['目', '芽', 'め', 'メ'],
  mo: ['藻', 'も', 'モ'],
  ya: ['矢', '屋', 'や', 'ヤ'],
  yu: ['湯', 'ゆ', 'ユ'],
  yo: ['世', '夜', 'よ', 'ヨ'],
  ra: ['ら', 'ラ'],
  ri: ['理', '利', 'り', 'リ'],
  ru: ['る', 'ル'],
  re: ['れ', 'レ'],
  ro: ['炉', 'ろ', 'ロ'],
  wa: ['輪', '和', 'わ', 'ワ'],
  n: ['ん', 'ン', 'nn'],
  ga: ['蛾', '画', 'が', 'ガ'],
  gi: ['義', 'ぎ', 'ギ'],
  gu: ['具', 'ぐ', 'グ'],
  ge: ['下', 'げ', 'ゲ'],
  go: ['五', '語', '碁', 'ご', 'ゴ'],
  kya: ['きゃ', 'キャ'],
  kyu: ['きゅ', 'キュ', '九'],
  kyo: ['きょ', 'キョ', '居'],
};

export function parseExampleWord(rawWord: string, rawMeaning?: string): LessonWordOption | null {
  const trimmed = (rawWord ?? '').trim();
  if (!trimmed) return null;
  const match = /^(.+?)\s*\(([^)]+)\)\s*$/.exec(trimmed);
  if (match && match[1]) {
    return {
      word: match[1].trim(),
      reading: match[2]?.trim(),
      meaning: (rawMeaning ?? '').trim() || 'Vocabulary word',
    };
  }
  return {
    word: trimmed,
    meaning: (rawMeaning ?? '').trim() || 'Vocabulary word',
  };
}

export function toKatakana(input: string): string {
  return Array.from(input)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x3041 && code <= 0x3096 ? String.fromCharCode(code + 0x60) : ch;
    })
    .join('');
}

export function toHiragana(input: string): string {
  return Array.from(input)
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x30a1 && code <= 0x30f6 ? String.fromCharCode(code - 0x60) : ch;
    })
    .join('');
}

export function buildResolvedLessonForCharacter(
  target: AlphabetCharacterItem,
  allChars: AlphabetCharacterItem[],
  rawCustom?: Partial<CharacterLessonArrangement> | Record<string, unknown>,
): CharacterLessonArrangement {
  const custom = (rawCustom ?? {}) as Partial<CharacterLessonArrangement>;

  const enabledStages =
    Array.isArray(custom.enabledStages) && custom.enabledStages.length > 0
      ? custom.enabledStages
          .map((s) => (String(s) === 'SPEAK_LETTER' ? 'SNAKE_WORDS' : s))
          .filter((s): s is AlphabetLessonStageType =>
            DEFAULT_STAGE_ORDER.includes(s as AlphabetLessonStageType),
          )
      : [...DEFAULT_STAGE_ORDER];

  // 1. Distractor Characters
  let distractorCharacters = Array.isArray(custom.distractorCharacters)
    ? custom.distractorCharacters.map((c) => String(c).trim()).filter((c) => c && c !== target.character)
    : [];
  if (distractorCharacters.length < 3) {
    const siblingChars = allChars
      .map((c) => c.character.trim())
      .filter((c) => c && c !== target.character);
    const isKata = /[\u30A0-\u30FF]/.test(target.character);
    const fallbackPool = isKata
      ? ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'サ', 'シ', 'タ', 'ナ', 'マ']
      : ['お', 'め', 'ぬ', 'わ', 'さ', 'ち', 'る', 'え', 'き', 'あ', 'い', 'う'];
    for (const candidate of [...siblingChars, ...fallbackPool]) {
      if (candidate !== target.character && !distractorCharacters.includes(candidate)) {
        distractorCharacters.push(candidate);
      }
      if (distractorCharacters.length >= 3) break;
    }
  }

  // 2. Distractor Sounds
  let distractorSounds = Array.isArray(custom.distractorSounds)
    ? custom.distractorSounds
        .map((s) => String(s).trim())
        .filter((s) => s && s.toLowerCase() !== target.romaji.toLowerCase())
    : [];
  if (distractorSounds.length < 3) {
    const siblingSounds = allChars
      .map((c) => c.romaji.trim())
      .filter((s) => s && s.toLowerCase() !== target.romaji.toLowerCase());
    const fallbackSounds = ['a', 'i', 'u', 'e', 'o', 'ka', 'ki', 'ku', 'sa', 'shi', 'ta', 'na'];
    for (const snd of [...siblingSounds, ...fallbackSounds]) {
      if (
        snd.toLowerCase() !== target.romaji.toLowerCase() &&
        !distractorSounds.some((x) => x.toLowerCase() === snd.toLowerCase())
      ) {
        distractorSounds.push(snd);
      }
      if (distractorSounds.length >= 3) break;
    }
  }

  // 3. Correct Words (containing target.character)
  let correctWords: LessonWordOption[] = Array.isArray(custom.correctWords)
    ? custom.correctWords
        .map((w) => ({
          word: String(w.word ?? '').trim(),
          reading: w.reading ? String(w.reading).trim() : undefined,
          meaning: String(w.meaning ?? '').trim() || 'Target word',
        }))
        .filter((w) => Boolean(w.word))
    : [];

  if (correctWords.length === 0) {
    const parsedOwn = parseExampleWord(target.exampleWord, target.exampleMeaning);
    if (parsedOwn && parsedOwn.word.includes(target.character)) {
      correctWords.push(parsedOwn);
    }
    for (const bw of BUILTIN_WORD_BANK[target.character] ?? []) {
      if (!correctWords.some((x) => x.word === bw.word)) {
        correctWords.push(bw);
      }
      if (correctWords.length >= 2) break;
    }
    // Check sibling example words that contain target.character
    if (correctWords.length < 2) {
      for (const ch of allChars) {
        const pw = parseExampleWord(ch.exampleWord, ch.exampleMeaning);
        if (pw && pw.word.includes(target.character) && !correctWords.some((x) => x.word === pw.word)) {
          correctWords.push(pw);
        }
        if (correctWords.length >= 2) break;
      }
    }
    if (correctWords.length === 0) {
      correctWords.push({
        word: parsedOwn?.word.includes(target.character) ? parsedOwn.word : target.character,
        reading: target.romaji,
        meaning: target.exampleMeaning || target.meaning || `Contains ${target.character}`,
      });
    }
  }

  if (correctWords.length < SNAKE_CORRECT_WORD_COUNT) {
    for (const bw of BUILTIN_WORD_BANK[target.character] ?? []) {
      if (!correctWords.some((x) => x.word === bw.word)) {
        correctWords.push(bw);
      }
      if (correctWords.length >= SNAKE_CORRECT_WORD_COUNT) break;
    }
  }
  if (correctWords.length < SNAKE_CORRECT_WORD_COUNT) {
    for (const ch of allChars) {
      const pw = parseExampleWord(ch.exampleWord, ch.exampleMeaning);
      if (pw && pw.word.includes(target.character) && !correctWords.some((x) => x.word === pw.word)) {
        correctWords.push(pw);
      }
      if (correctWords.length >= SNAKE_CORRECT_WORD_COUNT) break;
    }
  }
  const snakeFillers = ['さ', 'ま', 'り', 'き', 'な', 'た', 'は', 'や'];
  for (const filler of snakeFillers) {
    if (correctWords.length >= SNAKE_CORRECT_WORD_COUNT) break;
    const word = `${target.character}${filler}`;
    if (!correctWords.some((x) => x.word === word)) {
      correctWords.push({
        word,
        reading: `${target.romaji}${filler}`,
        meaning: `Word with ${target.character}`,
      });
    }
  }

  // 4. Distractor Words (NOT containing target.character)
  let distractorWords: LessonWordOption[] = Array.isArray(custom.distractorWords)
    ? custom.distractorWords
        .map((w) => ({
          word: String(w.word ?? '').trim(),
          reading: w.reading ? String(w.reading).trim() : undefined,
          meaning: String(w.meaning ?? '').trim() || 'Vocabulary word',
        }))
        .filter((w) => Boolean(w.word) && !w.word.includes(target.character))
    : [];

  if (distractorWords.length < 5) {
    const siblingWords = allChars
      .filter((c) => c.id !== target.id)
      .map((c) => parseExampleWord(c.exampleWord, c.exampleMeaning))
      .filter((w): w is LessonWordOption => Boolean(w && !w.word.includes(target.character)));

    for (const cand of [...siblingWords, ...FALLBACK_POOL_WORDS]) {
      if (
        !cand.word.includes(target.character) &&
        !distractorWords.some((x) => x.word === cand.word) &&
        !correctWords.some((x) => x.word === cand.word)
      ) {
        distractorWords.push(cand);
      }
      if (distractorWords.length >= 5) break;
    }
  }

  // 5. Accepted Voice Pronunciations
  const romajiLower = target.romaji.trim().toLowerCase();
  const baseAccepted = [
    target.character.trim(),
    toHiragana(target.character.trim()),
    toKatakana(target.character.trim()),
    romajiLower,
    ...(STT_KANJI_HOMOPHONES[romajiLower] ?? []),
  ].filter(Boolean);

  const customAccepted = Array.isArray(custom.acceptedPronunciations)
    ? custom.acceptedPronunciations.map((s) => String(s).trim()).filter(Boolean)
    : [];

  const acceptedPronunciations = Array.from(new Set([...customAccepted, ...baseAccepted]));

  return {
    characterId: target.id,
    enabledStages: enabledStages.length > 0 ? enabledStages : [...DEFAULT_STAGE_ORDER],
    xpReward: Math.max(5, Number(custom.xpReward) || 10),
    stage1Prompt:
      (custom.stage1Prompt ?? '').trim() ||
      `Observe the letter carefully and select the matching character for "${target.romaji}":`,
    distractorCharacters,
    distractorSounds,
    tracingTip:
      (custom.tracingTip ?? '').trim() ||
      `Draw on "${target.character}". Only the drawing on the letter is shown.`,
    correctWords,
    distractorWords,
    acceptedPronunciations,
  };
}

function cleanSpeechToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s。、．，,.!！？?ー〜~\-'"`]/g, '');
}

export function matchesSpokenPronunciation(
  transcripts: string[],
  target: AlphabetCharacterItem,
  acceptedList: string[],
): { matched: boolean; heardText: string } {
  const cleanHeardList = transcripts.map((t) => t.trim()).filter(Boolean);
  const firstHeard = cleanHeardList[0] ?? '';
  if (cleanHeardList.length === 0) {
    return { matched: false, heardText: '' };
  }

  const normalizedAccepted = new Set<string>();
  for (const item of acceptedList) {
    const cleaned = cleanSpeechToken(item);
    if (!cleaned) continue;
    normalizedAccepted.add(cleaned);
    normalizedAccepted.add(cleanSpeechToken(toHiragana(item)));
    normalizedAccepted.add(cleanSpeechToken(toKatakana(item)));
  }

  // Also accept if user spoke the character's example word clearly
  const parsedEx = parseExampleWord(target.exampleWord);
  if (parsedEx?.word) {
    normalizedAccepted.add(cleanSpeechToken(parsedEx.word));
    normalizedAccepted.add(cleanSpeechToken(toHiragana(parsedEx.word)));
  }

  for (const rawTranscript of cleanHeardList) {
    const cleaned = cleanSpeechToken(rawTranscript);
    const asHira = cleanSpeechToken(toHiragana(rawTranscript));
    const asKata = cleanSpeechToken(toKatakana(rawTranscript));

    if (
      normalizedAccepted.has(cleaned) ||
      normalizedAccepted.has(asHira) ||
      normalizedAccepted.has(asKata)
    ) {
      return { matched: true, heardText: rawTranscript };
    }

    // Single-mora vowel elongation tolerance (e.g. "ああ" when pronouncing "あ")
    const targetHira = cleanSpeechToken(toHiragana(target.character));
    if (targetHira && asHira === `${targetHira}${targetHira}`) {
      return { matched: true, heardText: rawTranscript };
    }
  }

  return { matched: false, heardText: firstHeard };
}

export function pickSnakeBoardWords(lesson: CharacterLessonArrangement): {
  correctWords: LessonWordOption[];
  distractorWords: LessonWordOption[];
} {
  return {
    correctWords: lesson.correctWords.slice(0, SNAKE_CORRECT_WORD_COUNT),
    distractorWords: lesson.distractorWords.slice(0, 5),
  };
}

export function getLocalCompletedCharsKey(userId: string, practiceId: string): string {
  return `knowmili_alphabet_completed_chars_${userId || 'guest'}_${practiceId}`;
}

export function readLocalCompletedCharIds(userId: string, practiceId: string): string[] {
  try {
    const raw = localStorage.getItem(getLocalCompletedCharsKey(userId, practiceId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

export function writeLocalCompletedCharIds(
  userId: string,
  practiceId: string,
  ids: string[],
): void {
  try {
    const unique = Array.from(new Set(ids.filter(Boolean)));
    localStorage.setItem(getLocalCompletedCharsKey(userId, practiceId), JSON.stringify(unique));
  } catch {
    // ignore storage errors
  }
}
