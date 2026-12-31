import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles, Trophy, Volume2 } from 'lucide-react';

interface HiraganaPair {
  kana: string;
  romaji: string;
  row: string;
  color: string;
}

const HIRAGANA_BANK: HiraganaPair[] = [
  // あ-row
  { kana: 'あ', romaji: 'a', row: 'あ-row', color: '#E11D48' },
  { kana: 'い', romaji: 'i', row: 'あ-row', color: '#2563EB' },
  { kana: 'う', romaji: 'u', row: 'あ-row', color: '#16A34A' },
  { kana: 'え', romaji: 'e', row: 'あ-row', color: '#EA580C' },
  { kana: 'お', romaji: 'o', row: 'あ-row', color: '#7C3AED' },
  // か-row
  { kana: 'か', romaji: 'ka', row: 'か-row', color: '#16A34A' },
  { kana: 'き', romaji: 'ki', row: 'か-row', color: '#EA580C' },
  { kana: 'く', romaji: 'ku', row: 'か-row', color: '#2563EB' },
  { kana: 'け', romaji: 'ke', row: 'か-row', color: '#9333EA' },
  { kana: 'こ', romaji: 'ko', row: 'か-row', color: '#DC2626' },
  // さ-row
  { kana: 'さ', romaji: 'sa', row: 'さ-row', color: '#16A34A' },
  { kana: 'し', romaji: 'shi', row: 'さ-row', color: '#EA580C' },
  { kana: 'す', romaji: 'su', row: 'さ-row', color: '#2563EB' },
  { kana: 'せ', romaji: 'se', row: 'さ-row', color: '#9333EA' },
  { kana: 'そ', romaji: 'so', row: 'さ-row', color: '#0D9488' },
  // た-row
  { kana: 'た', romaji: 'ta', row: 'た-row', color: '#E11D48' },
  { kana: 'ち', romaji: 'chi', row: 'た-row', color: '#2563EB' },
  { kana: 'つ', romaji: 'tsu', row: 'た-row', color: '#16A34A' },
  { kana: 'て', romaji: 'te', row: 'た-row', color: '#EA580C' },
  { kana: 'と', romaji: 'to', row: 'た-row', color: '#7C3AED' },
  // な-row
  { kana: 'な', romaji: 'na', row: 'な-row', color: '#16A34A' },
  { kana: 'に', romaji: 'ni', row: 'な-row', color: '#2563EB' },
  { kana: 'ぬ', romaji: 'nu', row: 'な-row', color: '#EA580C' },
  { kana: 'ね', romaji: 'ne', row: 'な-row', color: '#9333EA' },
  { kana: 'の', romaji: 'no', row: 'な-row', color: '#E11D48' },
  // は-row
  { kana: 'は', romaji: 'ha', row: 'は-row', color: '#2563EB' },
  { kana: 'ひ', romaji: 'hi', row: 'は-row', color: '#16A34A' },
  { kana: 'ふ', romaji: 'fu', row: 'は-row', color: '#EA580C' },
  { kana: 'へ', romaji: 'he', row: 'は-row', color: '#7C3AED' },
  { kana: 'ほ', romaji: 'ho', row: 'は-row', color: '#E11D48' },
  // ま-row
  { kana: 'ま', romaji: 'ma', row: 'ま-row', color: '#16A34A' },
  { kana: 'み', romaji: 'mi', row: 'ま-row', color: '#2563EB' },
  { kana: 'む', romaji: 'mu', row: 'ま-row', color: '#EA580C' },
  { kana: 'め', romaji: 'me', row: 'ま-row', color: '#9333EA' },
  { kana: 'も', romaji: 'mo', row: 'ま-row', color: '#0D9488' },
  // や/ら/わ-rows
  { kana: 'や', romaji: 'ya', row: 'や-row', color: '#E11D48' },
  { kana: 'ゆ', romaji: 'yu', row: 'や-row', color: '#2563EB' },
  { kana: 'よ', romaji: 'yo', row: 'や-row', color: '#16A34A' },
  { kana: 'ら', romaji: 'ra', row: 'ら-row', color: '#EA580C' },
  { kana: 'り', romaji: 'ri', row: 'ら-row', color: '#7C3AED' },
  { kana: 'る', romaji: 'ru', row: 'ら-row', color: '#16A34A' },
  { kana: 'れ', romaji: 're', row: 'ら-row', color: '#2563EB' },
  { kana: 'ろ', romaji: 'ro', row: 'ら-row', color: '#E11D48' },
  { kana: 'わ', romaji: 'wa', row: 'わ-row', color: '#0D9488' },
  { kana: 'を', romaji: 'wo', row: 'わ-row', color: '#7C3AED' },
  { kana: 'ん', romaji: 'n', row: 'わ-row', color: '#11183C' },
];

const KATAKANA_BANK: HiraganaPair[] = [
  // ア-row
  { kana: 'ア', romaji: 'a', row: 'ア-row', color: '#E11D48' },
  { kana: 'イ', romaji: 'i', row: 'ア-row', color: '#2563EB' },
  { kana: 'ウ', romaji: 'u', row: 'ア-row', color: '#16A34A' },
  { kana: 'エ', romaji: 'e', row: 'ア-row', color: '#EA580C' },
  { kana: 'オ', romaji: 'o', row: 'ア-row', color: '#7C3AED' },
  // カ-row
  { kana: 'カ', romaji: 'ka', row: 'カ-row', color: '#16A34A' },
  { kana: 'キ', romaji: 'ki', row: 'カ-row', color: '#EA580C' },
  { kana: 'ク', romaji: 'ku', row: 'カ-row', color: '#2563EB' },
  { kana: 'ケ', romaji: 'ke', row: 'カ-row', color: '#9333EA' },
  { kana: 'コ', romaji: 'ko', row: 'カ-row', color: '#DC2626' },
  // サ-row
  { kana: 'サ', romaji: 'sa', row: 'サ-row', color: '#16A34A' },
  { kana: 'シ', romaji: 'shi', row: 'サ-row', color: '#EA580C' },
  { kana: 'ス', romaji: 'su', row: 'サ-row', color: '#2563EB' },
  { kana: 'セ', romaji: 'se', row: 'サ-row', color: '#9333EA' },
  { kana: 'ソ', romaji: 'so', row: 'サ-row', color: '#0D9488' },
  // タ-row
  { kana: 'タ', romaji: 'ta', row: 'タ-row', color: '#E11D48' },
  { kana: 'チ', romaji: 'chi', row: 'タ-row', color: '#2563EB' },
  { kana: 'ツ', romaji: 'tsu', row: 'タ-row', color: '#16A34A' },
  { kana: 'テ', romaji: 'te', row: 'タ-row', color: '#EA580C' },
  { kana: 'ト', romaji: 'to', row: 'タ-row', color: '#7C3AED' },
  // ナ-row
  { kana: 'ナ', romaji: 'na', row: 'ナ-row', color: '#16A34A' },
  { kana: 'ニ', romaji: 'ni', row: 'ナ-row', color: '#2563EB' },
  { kana: 'ヌ', romaji: 'nu', row: 'ナ-row', color: '#EA580C' },
  { kana: 'ネ', romaji: 'ne', row: 'ナ-row', color: '#9333EA' },
  { kana: 'ノ', romaji: 'no', row: 'ナ-row', color: '#E11D48' },
  // ハ-row
  { kana: 'ハ', romaji: 'ha', row: 'ハ-row', color: '#2563EB' },
  { kana: 'ヒ', romaji: 'hi', row: 'ハ-row', color: '#16A34A' },
  { kana: 'フ', romaji: 'fu', row: 'ハ-row', color: '#EA580C' },
  { kana: 'ヘ', romaji: 'he', row: 'ハ-row', color: '#7C3AED' },
  { kana: 'ホ', romaji: 'ho', row: 'ハ-row', color: '#E11D48' },
  // マ-row
  { kana: 'マ', romaji: 'ma', row: 'マ-row', color: '#16A34A' },
  { kana: 'ミ', romaji: 'mi', row: 'マ-row', color: '#2563EB' },
  { kana: 'ム', romaji: 'mu', row: 'マ-row', color: '#EA580C' },
  { kana: 'メ', romaji: 'me', row: 'マ-row', color: '#9333EA' },
  { kana: 'モ', romaji: 'mo', row: 'マ-row', color: '#0D9488' },
  // ヤ/ラ/ワ-rows
  { kana: 'ヤ', romaji: 'ya', row: 'ヤ-row', color: '#E11D48' },
  { kana: 'ユ', romaji: 'yu', row: 'ヤ-row', color: '#2563EB' },
  { kana: 'ヨ', romaji: 'yo', row: 'ヤ-row', color: '#16A34A' },
  { kana: 'ラ', romaji: 'ra', row: 'ラ-row', color: '#EA580C' },
  { kana: 'リ', romaji: 'ri', row: 'ラ-row', color: '#7C3AED' },
  { kana: 'ル', romaji: 'ru', row: 'ラ-row', color: '#16A34A' },
  { kana: 'レ', romaji: 're', row: 'ラ-row', color: '#2563EB' },
  { kana: 'ロ', romaji: 'ro', row: 'ラ-row', color: '#E11D48' },
  { kana: 'ワ', romaji: 'wa', row: 'ワ-row', color: '#0D9488' },
  { kana: 'ヲ', romaji: 'wo', row: 'ワ-row', color: '#7C3AED' },
  { kana: 'ン', romaji: 'n', row: 'ワ-row', color: '#11183C' },
];

const HIRAGANA_ROW_FILTERS = ['ALL'];
const KATAKANA_ROW_FILTERS = ['ALL'];

interface GameCardItem {
  id: string;
  pairKey: string;
  kind: 'KANA' | 'ROMAJI';
  label: string;
  kanaForSpeech: string;
  color: string;
}

function speakKana(kana: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !kana) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(kana);
    u.lang = 'ja-JP';
    u.rate = 0.85;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function SakuraIcon() {
  return (
    <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((deg) => (
        <path
          key={deg}
          d="M32 30 C24 18, 24 8, 32 6 C40 8, 40 18, 32 30 Z"
          fill="#FFF1F5"
          stroke="#F472B6"
          strokeWidth="2"
          transform={`rotate(${deg} 32 32)`}
        />
      ))}
      <circle cx="32" cy="32" r="5" fill="#F472B6" />
    </svg>
  );
}

type GameDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

const DIFFICULTY_META: Record<
  GameDifficulty,
  { label: string; pairs: number; tiles: number; flipDelayMs: number }
> = {
  EASY: { label: 'Easy (12 Tiles)', pairs: 6, tiles: 12, flipDelayMs: 1000 },
  MEDIUM: { label: 'Medium (16 Tiles)', pairs: 8, tiles: 16, flipDelayMs: 750 },
  HARD: { label: 'Hard (20 Tiles)', pairs: 10, tiles: 20, flipDelayMs: 500 },
};

export function HiraganaMatchingGame({
  onBack,
  script = 'HIRAGANA',
}: {
  onBack?: () => void;
  script?: 'HIRAGANA' | 'KATAKANA';
}) {
  const bank = script === 'KATAKANA' ? KATAKANA_BANK : HIRAGANA_BANK;
  const rowFilters = script === 'KATAKANA' ? KATAKANA_ROW_FILTERS : HIRAGANA_ROW_FILTERS;
  const [rowFilter, setRowFilter] = useState<string>('ALL');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('MEDIUM');
  const [soundOn, setSoundOn] = useState(true);
  const [deck, setDeck] = useState<GameCardItem[]>([]);
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [locked, setLocked] = useState(false);

  const startNewGame = useCallback(
    (nextRow = rowFilter, nextDiff: GameDifficulty = difficulty) => {
      const nextPairs = DIFFICULTY_META[nextDiff].pairs;
      const pool =
        nextRow === 'ALL'
          ? bank
          : bank.filter((item) => item.row === nextRow);
      const picked = shuffleArray(pool).slice(0, Math.min(nextPairs, pool.length));
      const cards: GameCardItem[] = [];
      for (const p of picked) {
        cards.push({
          id: `kana-${p.kana}`,
          pairKey: p.kana,
          kind: 'KANA',
          label: p.kana,
          kanaForSpeech: p.kana,
          color: p.color,
        });
        cards.push({
          id: `romaji-${p.kana}`,
          pairKey: p.kana,
          kind: 'ROMAJI',
          label: p.romaji,
          kanaForSpeech: p.kana,
          color: '#11183C',
        });
      }
      setDeck(shuffleArray(cards));
      setFlippedIds([]);
      setMatchedKeys([]);
      setMoves(0);
      setSeconds(0);
      setLocked(false);
    },
    [bank, difficulty, rowFilter],
  );

  useEffect(() => {
    startNewGame(rowFilter, difficulty);
  }, [rowFilter, difficulty, startNewGame]);

  const totalPairs = useMemo(() => deck.length / 2, [deck.length]);
  const isWon = totalPairs > 0 && matchedKeys.length === totalPairs;

  useEffect(() => {
    if (isWon || deck.length === 0) return;
    const timer = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWon, deck.length]);

  const handleCardClick = (card: GameCardItem) => {
    if (locked || isWon) return;
    if (flippedIds.includes(card.id) || matchedKeys.includes(card.pairKey)) return;

    if (soundOn) speakKana(card.kanaForSpeech);

    const nextFlipped = [...flippedIds, card.id];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = deck.find((c) => c.id === nextFlipped[0]);
      const second = card;
      if (first && first.pairKey === second.pairKey) {
        setMatchedKeys((prev) => [...prev, second.pairKey]);
        setFlippedIds([]);
      } else {
        setLocked(true);
        window.setTimeout(() => {
          setFlippedIds([]);
          setLocked(false);
        }, DIFFICULTY_META[difficulty].flipDelayMs);
      }
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5 rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-black px-3 text-xs font-extrabold text-white hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
          <div>
            <h2 className="text-lg font-black text-slate-900">
              {script === 'KATAKANA'
                ? 'Katakana Sakura Matching Game'
                : 'Hiragana Sakura Matching Game'}
            </h2>
            <p className="text-xs font-semibold text-slate-500">
              Flip the sakura cards and match each{' '}
              {script === 'KATAKANA' ? 'Katakana' : 'Hiragana'} character with its Romaji!
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-800">
            Time: {formatTime(seconds)}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-800">
            Moves: {moves}
          </span>
          <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">
            Matched: {matchedKeys.length}/{totalPairs}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 ${
              soundOn ? 'bg-black text-[#ADFF2F]' : 'bg-slate-200 text-slate-600'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            {soundOn ? 'Sound On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="inline-flex items-center gap-1 rounded-full bg-black px-3.5 py-1.5 text-[#ADFF2F]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>
        </div>
      </div>

      {/* Row & Difficulty Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {rowFilters.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRowFilter(r)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
                rowFilter === r
                  ? 'bg-black text-[#ADFF2F]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {r === 'ALL' ? 'All 46 Kana' : r}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {(['EASY', 'MEDIUM', 'HARD'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficulty(lvl)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                difficulty === lvl
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {DIFFICULTY_META[lvl].label}
            </button>
          ))}
        </div>
      </div>

      {isWon && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#58CC02] bg-[#F6FDE8] p-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-7 w-7 text-[#58CC02]" />
            <div>
              <p className="text-sm font-black text-slate-900">
                Complete! You matched all {totalPairs} Hiragana pairs!
              </p>
              <p className="text-xs font-semibold text-slate-600">
                Finished in {formatTime(seconds)} with {moves} moves.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => startNewGame()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Play Again
          </button>
        </div>
      )}

      {/* Sakura Memory Grid */}
      <div className="mx-auto grid max-w-xl grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4">
        {deck.map((card) => {
          const isMatched = matchedKeys.includes(card.pairKey);
          const isFlipped = isMatched || flippedIds.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleCardClick(card)}
              disabled={isMatched || locked}
              aria-label={isFlipped ? card.label : 'Hidden sakura card'}
              className={`flex aspect-square items-center justify-center rounded-2xl border-2 transition-all duration-200 ${
                isMatched
                  ? 'border-emerald-400 bg-white shadow-sm'
                  : isFlipped
                    ? 'border-slate-300 bg-white shadow-md scale-[1.02]'
                    : 'border-emerald-500 bg-[#6EE7B7] shadow-sm hover:brightness-95 active:scale-95'
              }`}
            >
              {isFlipped ? (
                <span
                  className={`font-black select-none ${
                    card.kind === 'KANA' ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
                  }`}
                  style={{ color: card.color }}
                >
                  {card.label}
                </span>
              ) : (
                <SakuraIcon />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
