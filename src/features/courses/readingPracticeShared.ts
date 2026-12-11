import { broadcastLearningPathUpdate } from '@/features/learning-guide/learningPathShared';

export interface ReadingPracticeRecord {
  id: string;
  countryCode: string;
  levelLabel: string;
  title: string;
  passageText: string;
  phoneticGuide: string;
  translationText: string;
  ttsLocale: string;
  accentColor: string;
  xpReward: number;
  displayOrder: number;
  passThreshold?: number;
  acceptedVariants?: string[];
  status: string;
  updatedAt?: string;
}

export interface ReadingProgressRecord {
  id?: string;
  userId: string;
  readingPracticeId: string;
  subCategoryId?: string;
  completedNodeIds: string[];
  accuracyScore: number;
  xpEarned: number;
}

export interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

export interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative | undefined;
}

export interface BrowserSpeechRecognitionEvent {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult | undefined;
  };
}

export interface BrowserSpeechRecognitionErrorEvent {
  readonly error: string;
  readonly message?: string;
}

export interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

export function getSpeechRecognitionCtor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionConstructor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speakReadingPassage(text: string, locale: string, rate = 0.88): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale || 'ja-JP';
    utterance.rate = rate;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore unsupported speechSynthesis environments
  }
}

// High-frequency Japanese Kanji -> Hiragana mappings so beginner Hiragana passages match browser Kanji STT transcripts
const KANJI_TO_HIRAGANA_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['初めまして', 'はじめまして'],
  ['はじめまして', 'はじめまして'],
  ['宜しくお願いします', 'よろしくおねがいします'],
  ['よろしくお願いします', 'よろしくおねがいします'],
  ['お願い致します', 'おねがいいたします'],
  ['お願いします', 'おねがいします'],
  ['ありがとうございます', 'ありがとうございます'],
  ['おはようございます', 'おはようございます'],
  ['いらっしゃいませ', 'いらっしゃいませ'],
  ['お疲れ様です', 'おつかれさまです'],
  ['おつかれさまです', 'おつかれさまです'],
  ['朝ご飯', 'あさごはん'],
  ['朝ごはん', 'あさごはん'],
  ['昼ご飯', 'ひるごはん'],
  ['昼ごはん', 'ひるごはん'],
  ['晩ご飯', 'ばんごはん'],
  ['晩ごはん', 'ばんごはん'],
  ['夜ご飯', 'よるごはん'],
  ['日本語', 'にほんご'],
  ['英語', 'えいご'],
  ['勉強', 'べんきょう'],
  ['毎日', 'まいにち'],
  ['毎朝', 'まいあさ'],
  ['毎晩', 'まいばん'],
  ['毎週', 'まいしゅう'],
  ['今日', 'きょう'],
  ['明日', 'あした'],
  ['昨日', 'きのう'],
  ['今年', 'ことし'],
  ['来年', 'らいねん'],
  ['去年', 'きょねん'],
  ['今月', 'こんげつ'],
  ['来月', 'らいげつ'],
  ['今週', 'こんしゅう'],
  ['来週', 'らいしゅう'],
  ['午前', 'ごぜん'],
  ['午後', 'ごご'],
  ['時間', 'じかん'],
  ['先生', 'せんせい'],
  ['学生', 'がくせい'],
  ['学校', 'がっこう'],
  ['大学', 'だいがく'],
  ['会社', 'かいしゃ'],
  ['仕事', 'しごと'],
  ['職場', 'しょくば'],
  ['工場', 'こうじょう'],
  ['病院', 'びょういん'],
  ['銀行', 'ぎんこう'],
  ['郵便局', 'ゆうびんきょく'],
  ['図書館', 'としょかん'],
  ['レストラン', 'れすとらん'],
  ['コンビニ', 'こんびに'],
  ['スーパー', 'すーぱー'],
  ['ホテル', 'ほてる'],
  ['電車', 'でんしゃ'],
  ['地下鉄', 'ちかてつ'],
  ['自転車', 'じてんしゃ'],
  ['飛行機', 'ひこうき'],
  ['自動車', 'じどうしゃ'],
  ['友達', 'ともだち'],
  ['友だち', 'ともだち'],
  ['家族', 'かぞく'],
  ['両親', 'りょうしん'],
  ['お母さん', 'おかあさん'],
  ['お父さん', 'おとうさん'],
  ['お兄さん', 'おにいさん'],
  ['お姉さん', 'おねえさん'],
  ['元気', 'げんき'],
  ['天気', 'てんき'],
  ['名前', 'なまえ'],
  ['出身', 'しゅっしん'],
  ['趣味', 'しゅみ'],
  ['音楽', 'おんがく'],
  ['映画', 'えいが'],
  ['料理', 'りょうり'],
  ['買い物', 'かいもの'],
  ['散歩', 'さんぽ'],
  ['旅行', 'りょこう'],
  ['写真', 'しゃしん'],
  ['電話', 'でんわ'],
  ['部屋', 'へや'],
  ['教室', 'きょうしつ'],
  ['食堂', 'しょくどう'],
  ['野菜', 'やさい'],
  ['果物', 'くだもの'],
  ['牛乳', 'ぎゅうにゅう'],
  ['お茶', 'おちゃ'],
  ['お水', 'おみず'],
  ['ご飯', 'ごはん'],
  ['東京', 'とうきょう'],
  ['大阪', 'おおさか'],
  ['京都', 'きょうと'],
  ['日本', 'にほん'],
  ['外国', 'がいこく'],
  ['介護', 'かいご'],
  ['農業', 'のうぎょう'],
  ['外食', 'がいしょく'],
  ['建設', 'けんせつ'],
  ['安全', 'あんぜん'],
  ['確認', 'かくにん'],
  ['準備', 'じゅんび'],
  ['掃除', 'そうじ'],
  ['洗濯', 'せんたく'],
  ['食べます', 'たべます'],
  ['飲みます', 'のみます'],
  ['行きます', 'いきます'],
  ['来ます', 'きます'],
  ['帰ります', 'かえります'],
  ['見ます', 'みます'],
  ['聞きます', 'ききます'],
  ['読みます', 'よみます'],
  ['書きます', 'かきます'],
  ['話します', 'はなします'],
  ['買います', 'かいます'],
  ['起きます', 'おきます'],
  ['寝ます', 'ねます'],
  ['働きます', 'はたらきます'],
  ['休みます', 'やすみます'],
  ['分かります', 'わかります'],
  ['わかります', 'わかります'],
  ['好き', 'すき'],
  ['大好き', 'だいすき'],
  ['上手', 'じょうず'],
  ['大切', 'たいせつ'],
  ['便利', 'べんり'],
  ['静か', 'しずか'],
  ['綺麗', 'きれい'],
  ['有名', 'ゆうめい'],
  ['新しい', 'あたらしい'],
  ['古い', 'ふるい'],
  ['大きい', 'おおきい'],
  ['小さい', 'ちいさい'],
  ['高い', 'たかい'],
  ['安い', 'やすい'],
  ['美味しい', 'おいしい'],
  ['おいしい', 'おいしい'],
  ['楽しい', 'たのしい'],
  ['忙しい', 'いそがしい'],
  ['難しい', 'むずかしい'],
  ['易しい', 'やさしい'],
  ['優しい', 'やさしい'],
  ['暑い', 'あつい'],
  ['寒い', 'さむい'],
  ['暖かい', 'あたたかい'],
  ['涼しい', 'すずしい'],
  ['日曜日', 'にちようび'],
  ['月曜日', 'げつようび'],
  ['火曜日', 'かようび'],
  ['水曜日', 'すいようび'],
  ['木曜日', 'もくようび'],
  ['金曜日', 'きんようび'],
  ['土曜日', 'どようび'],
  ['田中', 'たなか'],
  ['山田', 'やまだ'],
  ['佐藤', 'さとう'],
  ['鈴木', 'すずき'],
  ['桜', 'さくら'],
  ['私', 'わたし'],
  ['僕', 'ぼく'],
  ['朝', 'あさ'],
  ['昼', 'ひる'],
  ['夜', 'よる'],
  ['晩', 'ばん'],
  ['今', 'いま'],
  ['家', 'いえ'],
  ['駅', 'えき'],
  ['車', 'くるま'],
  ['水', 'みず'],
  ['肉', 'にく'],
  ['魚', 'さかな'],
  ['本', 'ほん'],
  ['人', 'ひと'],
  ['方', 'かた'],
  ['国', 'くに'],
  ['町', 'まち'],
  ['店', 'みせ'],
  ['道', 'みち'],
  ['山', 'やま'],
  ['川', 'かわ'],
  ['海', 'うみ'],
  ['空', 'そら'],
  ['雨', 'あめ'],
  ['雪', 'ゆき'],
  ['花', 'はな'],
  ['木', 'き'],
  ['犬', 'いぬ'],
  ['猫', 'ねこ'],
  ['手', 'て'],
  ['目', 'め'],
  ['耳', 'みみ'],
  ['口', 'くち'],
  ['足', 'あし'],
  ['何', 'なに'],
  ['誰', 'だれ'],
  ['前', 'まえ'],
  ['後', 'うしろ'],
  ['上', 'うえ'],
  ['下', 'した'],
  ['中', 'なか'],
  ['外', 'そと'],
  ['右', 'みぎ'],
  ['左', 'ひだり'],
  ['北', 'きた'],
  ['南', 'みなみ'],
  ['東', 'ひがし'],
  ['西', 'にし'],
  ['一', 'いち'],
  ['二', 'に'],
  ['三', 'さん'],
  ['四', 'よん'],
  ['五', 'ご'],
  ['六', 'ろく'],
  ['七', 'なな'],
  ['八', 'はち'],
  ['九', 'きゅう'],
  ['十', 'じゅう'],
  ['百', 'ひゃく'],
  ['千', 'せん'],
  ['万', 'まん'],
  ['円', 'えん'],
  ['時', 'じ'],
  ['分', 'ふん'],
  ['半', 'はん'],
  ['年', 'ねん'],
  ['月', 'がつ'],
  ['日', 'にち'],
];

const SORTED_KANJI_PAIRS = [...KANJI_TO_HIRAGANA_PAIRS].sort((a, b) => b[0].length - a[0].length);

const DIGRAPH_ROMAJI: Record<string, string> = {
  きゃ: 'kya',
  きゅ: 'kyu',
  きょ: 'kyo',
  しゃ: 'sha',
  しゅ: 'shu',
  しょ: 'sho',
  ちゃ: 'cha',
  ちゅ: 'chu',
  ちょ: 'cho',
  にゃ: 'nya',
  にゅ: 'nyu',
  にょ: 'nyo',
  ひゃ: 'hya',
  ひゅ: 'hyu',
  ひょ: 'hyo',
  みゃ: 'mya',
  みゅ: 'myu',
  みょ: 'myo',
  りゃ: 'rya',
  りゅ: 'ryu',
  りょ: 'ryo',
  ぎゃ: 'gya',
  ぎゅ: 'gyu',
  ぎょ: 'gyo',
  じゃ: 'ja',
  じゅ: 'ju',
  じょ: 'jo',
  びゃ: 'bya',
  びゅ: 'byu',
  びょ: 'byo',
  ぴゃ: 'pya',
  ぴゅ: 'pyu',
  ぴょ: 'pyo',
};

const MONOGRAPH_ROMAJI: Record<string, string> = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  さ: 'sa',
  し: 'shi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  た: 'ta',
  ち: 'chi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ya',
  ゆ: 'yu',
  よ: 'yo',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'wa',
  を: 'o',
  ん: 'n',
  が: 'ga',
  ぎ: 'gi',
  ぐ: 'gu',
  げ: 'ge',
  ご: 'go',
  ざ: 'za',
  じ: 'ji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  だ: 'da',
  ぢ: 'ji',
  づ: 'zu',
  で: 'de',
  ど: 'do',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ぁ: 'a',
  ぃ: 'i',
  ぅ: 'u',
  ぇ: 'e',
  ぉ: 'o',
};

function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

export function stripPunctuationAndSpaces(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[。、．，！？!?.,;:'"“”‘’「」『』（）()［］[\]・…—\-~\s\n\r]/g, '');
}

export function normalizeJapanesePhonetic(raw: string): string {
  let s = stripPunctuationAndSpaces(raw);
  for (const [kanji, hira] of SORTED_KANJI_PAIRS) {
    if (s.includes(kanji)) {
      s = s.split(kanji).join(hira);
    }
  }
  s = katakanaToHiragana(s);
  // Spoken equivalence for topic particle は->わ, object particle を->お, and prolonged sound mark ー
  s = s.replace(/は/g, 'わ').replace(/を/g, 'お').replace(/ー/g, '');
  s = s.replace(/おう/g, 'お').replace(/おお/g, 'お').replace(/う+/g, 'う');
  return s;
}

function hiraganaToPhoneticRomaji(raw: string): string {
  const hira = katakanaToHiragana(stripPunctuationAndSpaces(raw));
  let result = '';
  let i = 0;
  while (i < hira.length) {
    if (hira[i] === 'っ' && i + 1 < hira.length) {
      const nextTwo = hira.slice(i + 1, i + 3);
      const nextRom = DIGRAPH_ROMAJI[nextTwo] ?? MONOGRAPH_ROMAJI[hira[i + 1] ?? ''] ?? '';
      if (nextRom[0]) {
        result += nextRom[0];
      }
      i += 1;
      continue;
    }
    if (hira[i] === 'ー') {
      i += 1;
      continue;
    }
    const pair = hira.slice(i, i + 2);
    if (DIGRAPH_ROMAJI[pair]) {
      result += DIGRAPH_ROMAJI[pair];
      i += 2;
      continue;
    }
    const single = hira[i] ?? '';
    if (MONOGRAPH_ROMAJI[single]) {
      result += MONOGRAPH_ROMAJI[single];
    } else {
      result += single;
    }
    i += 1;
  }
  // Normalize spoken particles & long vowels in romaji representation
  return result
    .replace(/watashiha/g, 'watashiwa')
    .replace(/konnichiha/g, 'konnichiwa')
    .replace(/konbanha/g, 'konbanwa')
    .replace(/ou/g, 'o')
    .replace(/oo/g, 'o')
    .replace(/uu/g, 'u')
    .replace(/ei/g, 'e')
    .replace(/ee/g, 'e')
    .replace(/aa/g, 'a')
    .replace(/ii/g, 'i');
}

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (curr[j - 1] ?? 0) + 1,
        (prev[j] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j] ?? 0;
    }
  }
  return prev[b.length] ?? 0;
}

function computeSimilarityPercent(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 100;
  // If user spoke the complete target inside a slightly longer mic capture (e.g. slight leading/trailing word)
  if (b.includes(a) && a.length >= 4) {
    const ratio = a.length / b.length;
    if (ratio >= 0.7) return Math.round(92 + ratio * 8);
  }
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshteinDistance(a, b);
  return Math.max(0, Math.min(100, Math.round(((maxLen - dist) / maxLen) * 100)));
}

export interface ParagraphVoiceMatchResult {
  isCorrect: boolean;
  accuracy: number;
  threshold: number;
}

export function evaluateSpokenParagraph({
  spokenText,
  passageText,
  phoneticGuide,
  acceptedVariants = [],
  passThreshold = 80,
}: {
  spokenText: string;
  passageText: string;
  phoneticGuide?: string;
  acceptedVariants?: string[];
  passThreshold?: number;
}): ParagraphVoiceMatchResult {
  const threshold = Math.min(100, Math.max(50, Number(passThreshold) || 80));
  const cleanSpokenRaw = stripPunctuationAndSpaces(spokenText);
  if (!cleanSpokenRaw) {
    return { isCorrect: false, accuracy: 0, threshold };
  }

  const candidates = [passageText, ...acceptedVariants].filter((t) => Boolean(t?.trim()));
  const spokenJp = normalizeJapanesePhonetic(spokenText);
  const spokenRomaji = hiraganaToPhoneticRomaji(spokenJp);

  let bestScore = 0;

  for (const candidate of candidates) {
    const candRaw = stripPunctuationAndSpaces(candidate);
    const candJp = normalizeJapanesePhonetic(candidate);
    const candRomaji = hiraganaToPhoneticRomaji(candJp);

    bestScore = Math.max(
      bestScore,
      computeSimilarityPercent(candRaw, cleanSpokenRaw),
      computeSimilarityPercent(candJp, spokenJp),
      computeSimilarityPercent(candRomaji, spokenRomaji),
    );
  }

  if (phoneticGuide?.trim()) {
    const guideNorm = hiraganaToPhoneticRomaji(phoneticGuide);
    bestScore = Math.max(
      bestScore,
      computeSimilarityPercent(guideNorm, spokenRomaji),
      computeSimilarityPercent(stripPunctuationAndSpaces(phoneticGuide), cleanSpokenRaw),
    );
  }

  return {
    isCorrect: bestScore >= threshold,
    accuracy: bestScore,
    threshold,
  };
}

// LocalStorage progress helpers for instant Learning Guide step synchronization
const LOCAL_READING_PROGRESS_PREFIX = 'knowmili_completed_reading_';

export interface LocalReadingCompletionState {
  readingPracticeIds: string[];
  nodeIds: string[];
}

export function readLocalCompletedReading(userId: string): LocalReadingCompletionState {
  if (typeof window === 'undefined') {
    return { readingPracticeIds: [], nodeIds: [] };
  }
  try {
    const raw = localStorage.getItem(`${LOCAL_READING_PROGRESS_PREFIX}${userId || 'guest'}`);
    if (!raw) return { readingPracticeIds: [], nodeIds: [] };
    const parsed = JSON.parse(raw) as Partial<LocalReadingCompletionState>;
    return {
      readingPracticeIds: Array.isArray(parsed.readingPracticeIds)
        ? parsed.readingPracticeIds.map(String)
        : [],
      nodeIds: Array.isArray(parsed.nodeIds) ? parsed.nodeIds.map(String) : [],
    };
  } catch {
    return { readingPracticeIds: [], nodeIds: [] };
  }
}

export function markLocalReadingCompleted(
  userId: string,
  readingPracticeId: string,
  nodeId?: string,
  subCategoryId?: string,
): void {
  if (typeof window === 'undefined') return;
  try {
    const prev = readLocalCompletedReading(userId);
    const next: LocalReadingCompletionState = {
      readingPracticeIds: Array.from(
        new Set([...prev.readingPracticeIds, readingPracticeId].filter(Boolean)),
      ),
      nodeIds: Array.from(
        new Set([...prev.nodeIds, ...(nodeId ? [nodeId] : [])].filter(Boolean)),
      ),
    };
    localStorage.setItem(
      `${LOCAL_READING_PROGRESS_PREFIX}${userId || 'guest'}`,
      JSON.stringify(next),
    );
  } catch {
    // ignore storage quota errors
  }
  broadcastLearningPathUpdate(subCategoryId);
}
