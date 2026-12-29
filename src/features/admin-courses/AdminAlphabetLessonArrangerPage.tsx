import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Layers,
  PenTool,
  Plus,
  Save,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import { broadcastFoundationUpdate } from '@/features/courses/DynamicCategoryPage';
import {
  DEFAULT_LESSON_STAGES,
  buildResolvedLessonForCharacter,
  type AlphabetLessonStageType,
  type CharacterLessonArrangement,
  type LessonWordOption,
} from '@/features/courses/alphabetLessonShared';
import { useAuthStore } from '@/stores/auth.store';
import type {
  AlphabetCharacterItem,
  AlphabetPracticeRecord,
} from './AdminAlphabetPracticePage';

interface ExtendedAlphabetRecord extends AlphabetPracticeRecord {
  lessonArrangements?: Record<string, Partial<CharacterLessonArrangement>>;
}

function speakPreview(text: string, locale: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale || 'ja-JP';
    u.rate = 0.88;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore speech synthesis errors
  }
}

export function AdminAlphabetLessonArrangerPage() {
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);

  const [selectedPracticeId, setSelectedPracticeId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('ALL');
  const [selectedCharId, setSelectedCharId] = useState<string>('');

  const [arrangementsMap, setArrangementsMap] = useState<
    Record<string, CharacterLessonArrangement>
  >({});
  const [draftConfig, setDraftConfig] = useState<CharacterLessonArrangement | null>(null);

  const [newCorrectWord, setNewCorrectWord] = useState({ word: '', meaning: '' });
  const [newDistractorWord, setNewDistractorWord] = useState({ word: '', meaning: '' });
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: practices = [], isLoading } = useQuery<ExtendedAlphabetRecord[]>({
    queryKey: ['admin-foundation-alphabet'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load alphabet practice sets');
      return (await res.json()) as ExtendedAlphabetRecord[];
    },
  });

  // Auto-select first alphabet set
  useEffect(() => {
    if (!selectedPracticeId && practices.length > 0 && practices[0]) {
      setSelectedPracticeId(practices[0].id);
    }
  }, [practices, selectedPracticeId]);

  const activePractice = useMemo(
    () => practices.find((p) => p.id === selectedPracticeId) ?? null,
    [practices, selectedPracticeId],
  );

  const allChars = useMemo(() => activePractice?.characters ?? [], [activePractice]);
  const subTopics = useMemo(() => activePractice?.subTopics ?? [], [activePractice]);

  // Hydrate arrangementsMap whenever activePractice changes
  useEffect(() => {
    if (!activePractice) {
      setArrangementsMap({});
      setSelectedCharId('');
      setDraftConfig(null);
      return;
    }

    const rawMap = activePractice.lessonArrangements ?? {};
    const nextMap: Record<string, CharacterLessonArrangement> = {};
    for (const ch of activePractice.characters ?? []) {
      const existing = rawMap[ch.id];
      if (existing) {
        nextMap[ch.id] = buildResolvedLessonForCharacter(
          ch,
          activePractice.characters ?? [],
          existing,
        );
      }
    }
    setArrangementsMap(nextMap);
    setSelectedTopicId('ALL');

    const firstChar = activePractice.characters?.[0];
    if (firstChar) {
      setSelectedCharId(firstChar.id);
      setDraftConfig(
        nextMap[firstChar.id] ??
          buildResolvedLessonForCharacter(firstChar, activePractice.characters ?? []),
      );
    } else {
      setSelectedCharId('');
      setDraftConfig(null);
    }
  }, [activePractice]);

  const filteredChars = useMemo(() => {
    if (selectedTopicId === 'ALL') return allChars;
    return allChars.filter((c) => c.subTopicId === selectedTopicId);
  }, [allChars, selectedTopicId]);

  const selectedChar: AlphabetCharacterItem | null = useMemo(
    () => allChars.find((c) => c.id === selectedCharId) ?? null,
    [allChars, selectedCharId],
  );

  const handleSelectCharacter = (ch: AlphabetCharacterItem) => {
    // Commit current draftConfig into local arrangementsMap before switching letters
    if (selectedCharId && draftConfig) {
      setArrangementsMap((prev) => ({ ...prev, [selectedCharId]: draftConfig }));
    }
    setSelectedCharId(ch.id);
    const resolved =
      arrangementsMap[ch.id] ?? buildResolvedLessonForCharacter(ch, allChars, undefined);
    setDraftConfig(resolved);
    setFeedback(null);
  };

  const toggleStage = (stageType: AlphabetLessonStageType) => {
    if (!draftConfig) return;
    const exists = draftConfig.enabledStages.includes(stageType);
    if (exists && draftConfig.enabledStages.length <= 1) return; // keep at least 1 stage
    const nextStages = exists
      ? draftConfig.enabledStages.filter((s) => s !== stageType)
      : [...draftConfig.enabledStages, stageType];
    setDraftConfig({ ...draftConfig, enabledStages: nextStages });
  };

  const moveStage = (stageType: AlphabetLessonStageType, delta: -1 | 1) => {
    if (!draftConfig) return;
    const idx = draftConfig.enabledStages.indexOf(stageType);
    if (idx < 0) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= draftConfig.enabledStages.length) return;
    const next = [...draftConfig.enabledStages];
    const [moved] = next.splice(idx, 1);
    if (moved) next.splice(targetIdx, 0, moved);
    setDraftConfig({ ...draftConfig, enabledStages: next });
  };

  const handleAutoGenerateAllLetters = () => {
    if (!activePractice) return;
    const generated: Record<string, CharacterLessonArrangement> = {};
    for (const ch of allChars) {
      generated[ch.id] = buildResolvedLessonForCharacter(ch, allChars, arrangementsMap[ch.id]);
    }
    setArrangementsMap(generated);
    if (selectedChar) {
      setDraftConfig(generated[selectedChar.id] ?? null);
    }
    setFeedback({
      type: 'success',
      text: `Auto-arranged 5-stage practice lessons for all ${allChars.length} letters. Click "Save Lesson Arrangements" to publish!`,
    });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activePractice) throw new Error('Please select an Alphabet Practice set first.');
      const nextMap = { ...arrangementsMap };
      if (selectedCharId && draftConfig) {
        nextMap[selectedCharId] = draftConfig;
      }

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/alphabet-lesson-arranger`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          practiceId: activePractice.id,
          lessonArrangements: nextMap,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || 'Failed to save lesson arrangements');
      }
      setArrangementsMap(nextMap);
      return res.json();
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-foundation-alphabet'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-foundation-alphabet'] }),
      ]);
      broadcastFoundationUpdate();
      setFeedback({
        type: 'success',
        text: '5-Stage Letter Lesson arrangements saved and synced to the Student Practice Player!',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const addWordOption = (kind: 'correct' | 'distractor') => {
    if (!draftConfig) return;
    const src = kind === 'correct' ? newCorrectWord : newDistractorWord;
    if (!src.word.trim()) return;
    const entry: LessonWordOption = {
      word: src.word.trim(),
      meaning: src.meaning.trim() || 'Vocabulary word',
    };
    if (kind === 'correct') {
      setDraftConfig({
        ...draftConfig,
        correctWords: [...draftConfig.correctWords, entry],
      });
      setNewCorrectWord({ word: '', meaning: '' });
    } else {
      setDraftConfig({
        ...draftConfig,
        distractorWords: [...draftConfig.distractorWords, entry],
      });
      setNewDistractorWord({ word: '', meaning: '' });
    }
  };

  const livePreviewUrl = useMemo(() => {
    if (!activePractice || !selectedChar) return '';
    const base = authUser
      ? `/${authUser.id}/foundation/alphabet/${activePractice.id}/lesson/${selectedChar.id}`
      : `/foundation/alphabet/${activePractice.id}/lesson/${selectedChar.id}`;
    return base;
  }, [activePractice, authUser, selectedChar]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-[#000000] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Course Management • Foundation Level Management
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Alphabet Lesson Arranger</h1>
          <p className="text-xs text-slate-500">
            Configure the 5-stage interactive mastery lesson for each letter tile: 1) Select Letter,
            2) Select Sound, 3) Trace &amp; Draw, 4) Select Words, and 5) Snake Word Game.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allChars.length > 0 && (
            <Button
              type="button"
              variant="outline"
              onClick={handleAutoGenerateAllLetters}
              className="h-10 rounded-xl bg-[#F6FDE8] text-xs font-extrabold text-black hover:bg-[#ADFF2F]"
            >
              <Wand2 className="mr-1.5 h-4 w-4" />
              Auto-Arrange All {allChars.length} Letters
            </Button>
          )}
          <Button
            type="button"
            disabled={saveMutation.isPending || !activePractice}
            onClick={() => saveMutation.mutate()}
            className="h-10 rounded-xl bg-[#000000] px-5 text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Lesson Arrangements'}
          </Button>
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

      {/* Step 1: Select Alphabet Set & Letter Tile */}
      <div className="space-y-4 rounded-2xl bg-white p-6 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#000000] text-xs font-extrabold text-[#ADFF2F]">
              1
            </span>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              Select Alphabet Set &amp; Target Letter Tile
            </h2>
          </div>

          {livePreviewUrl && (
            <Link
              to={livePreviewUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-[#0B5FFF] hover:bg-slate-200"
            >
              <span>Test Live Letter Lesson ({selectedChar?.character})</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {isLoading ? (
          <p className="text-xs text-slate-500">Loading alphabet sets...</p>
        ) : practices.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
            No Alphabet Practice sets created yet.{' '}
            <Link to="/admin/foundation/alphabet-practice" className="font-bold text-[#0B5FFF] underline">
              Create an Alphabet Set first &rarr;
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-600">
                  Alphabet Practice Set
                </label>
                <select
                  value={selectedPracticeId}
                  onChange={(e) => setSelectedPracticeId(e.target.value)}
                  className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-bold"
                >
                  {practices.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.countryCode}] {p.cardTitle || p.title} ({p.characters?.length ?? 0}{' '}
                      letters) — {p.categoryTitle || p.scriptName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-600">
                  Filter by Sub-Topic
                </label>
                <select
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
                >
                  <option value="ALL">All Sub-Topics ({allChars.length} letters)</option>
                  {subTopics.map((st, idx) => (
                    <option key={st.id} value={st.id}>
                      {idx + 1}. {st.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Letter Tiles Picker */}
            {filteredChars.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                No letters in this sub-topic yet.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {filteredChars.map((ch, idx) => {
                  const isSelected = ch.id === selectedCharId;
                  const isCustomized = Boolean(arrangementsMap[ch.id]);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleSelectCharacter(ch)}
                      className={`relative flex min-w-[68px] flex-col items-center rounded-2xl border px-3 py-2.5 transition ${
                        isSelected
                          ? 'border-black bg-[#000000] text-white ring-4 ring-[#ADFF2F]'
                          : 'border-slate-200 bg-slate-50 text-[#11183C] hover:bg-white'
                      }`}
                    >
                      <span className="text-[10px] font-bold opacity-60">#{idx + 1}</span>
                      <span className="text-xl font-black">{ch.character}</span>
                      <span
                        className={`text-[11px] font-extrabold ${
                          isSelected ? 'text-[#ADFF2F]' : 'text-[#0B5FFF]'
                        }`}
                      >
                        {ch.romaji}
                      </span>
                      {isCustomized && (
                        <span
                          title="Lesson configured"
                          className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#58CC02] text-white"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Step 2: 5-Stage Lesson Arranger for Selected Letter */}
      {selectedChar && draftConfig && activePractice && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Stage Sequence Order & Toggle */}
          <div className="space-y-4 rounded-2xl bg-white p-6 shadow-md shadow-black/5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-2xl text-xl font-black text-white shadow-sm"
                  style={{ backgroundColor: activePractice.accentColor || '#58CC02' }}
                >
                  {selectedChar.character}
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#11183C]">
                    Lesson Flow for &ldquo;{selectedChar.character}&rdquo; ({selectedChar.romaji})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Reorder or toggle the 5 practice stages &amp; XP reward
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => speakPreview(selectedChar.character, activePractice.ttsLocale)}
                className="rounded-xl bg-[#F6FDE8] p-2.5 text-black hover:bg-[#ADFF2F]"
                title="Listen to character"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-slate-600">
                XP Earned When Letter Finishes &amp; Locks
              </label>
              <input
                type="number"
                min={5}
                value={draftConfig.xpReward}
                onChange={(e) =>
                  setDraftConfig({
                    ...draftConfig,
                    xpReward: Math.max(5, Number(e.target.value) || 10),
                  })
                }
                className="h-9 w-32 rounded-xl bg-slate-50 px-3 text-xs font-extrabold"
              />
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Ordered Practice Session Stages ({draftConfig.enabledStages.length} Active)
              </p>

              {/* Render enabled stages in their current arranged order first, then any disabled ones */}
              {[
                ...draftConfig.enabledStages,
                ...DEFAULT_LESSON_STAGES.map((s) => s.type).filter(
                  (t) => !draftConfig.enabledStages.includes(t),
                ),
              ].map((stageType) => {
                const meta = DEFAULT_LESSON_STAGES.find((s) => s.type === stageType);
                if (!meta) return null;
                const enabledIdx = draftConfig.enabledStages.indexOf(stageType);
                const isEnabled = enabledIdx >= 0;

                return (
                  <div
                    key={stageType}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 transition ${
                      isEnabled
                        ? 'border-slate-200 bg-slate-50/80'
                        : 'border-dashed border-slate-200 bg-white opacity-55'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => toggleStage(stageType)}
                        className="mt-1 h-4 w-4 accent-black"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          {isEnabled && (
                            <span className="rounded-md bg-black px-1.5 py-0.5 text-[10px] font-extrabold text-[#ADFF2F]">
                              Step {enabledIdx + 1}
                            </span>
                          )}
                          <span className="text-xs font-extrabold text-[#11183C]">
                            {meta.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{meta.description}</p>
                      </div>
                    </div>

                    {isEnabled && (
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveStage(stageType, -1)}
                          className="rounded p-1 text-slate-500 hover:bg-white"
                          title="Move stage earlier"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStage(stageType, 1)}
                          className="rounded p-1 text-slate-500 hover:bg-white"
                          title="Move stage later"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#F6FDE8] p-3.5 text-[11px] leading-relaxed text-slate-700">
              <strong>Progression Rule:</strong> When a student finishes all active stages for{' '}
              <strong>{selectedChar.character}</strong>, this letter automatically marks as{' '}
              <strong>Finished &amp; Locked</strong> and unlocks the next letter in sequence.
            </div>
          </div>

          {/* Right Column: Detailed Content Configuration for All 5 Stages */}
          <div className="space-y-4 rounded-2xl bg-white p-6 shadow-md shadow-black/5 lg:col-span-7">
            <h2 className="text-sm font-extrabold text-[#11183C]">
              Customize Stage Content for &ldquo;{selectedChar.character}&rdquo;
            </h2>

            {/* Stage 1 & Stage 2 */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                <p className="text-xs font-extrabold text-[#11183C]">
                  1. Select Correct Character (Distractor Letters)
                </p>
                <p className="text-[11px] text-slate-500">
                  Comma-separated look-alike characters shown alongside{' '}
                  <strong>{selectedChar.character}</strong>:
                </p>
                <input
                  value={draftConfig.distractorCharacters.join(', ')}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      distractorCharacters: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="e.g. お, め, ぬ"
                  className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold"
                />
              </div>

              <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                <p className="text-xs font-extrabold text-[#11183C]">
                  2. Select Correct Sound (Distractor Sounds)
                </p>
                <p className="text-[11px] text-slate-500">
                  Comma-separated wrong sounds shown alongside{' '}
                  <strong>{selectedChar.romaji}</strong>:
                </p>
                <input
                  value={draftConfig.distractorSounds.join(', ')}
                  onChange={(e) =>
                    setDraftConfig({
                      ...draftConfig,
                      distractorSounds: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="e.g. i, u, o"
                  className="h-9 w-full rounded-xl bg-white px-3 text-xs font-bold"
                />
              </div>
            </div>

            {/* Stage 3: Tracing / Drawing Guide */}
            <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                <PenTool className="h-3.5 w-3.5 text-[#58CC02]" />
                3. Draw &amp; Trace Over Letter — Writing Guidance Tip
              </p>
              <p className="text-[11px] text-slate-500">
                The writing pad is black around the letter. A drawing is correct only when it stays
                on top of the letter. Drawing on the black background asks the learner to draw again.
              </p>
              <input
                value={draftConfig.tracingTip}
                onChange={(e) => setDraftConfig({ ...draftConfig, tracingTip: e.target.value })}
                placeholder="Stroke order or handwriting tip shown above the drawing canvas..."
                className="h-9 w-full rounded-xl bg-white px-3 text-xs"
              />
            </div>

            {/* Stage 4: Words Containing This Letter vs Distractor Words */}
            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                <Layers className="h-3.5 w-3.5 text-[#0B5FFF]" />
                4. Select Words Containing &ldquo;{selectedChar.character}&rdquo;
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Correct Words */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-emerald-700">
                    Correct Words (Contain &ldquo;{selectedChar.character}&rdquo;)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {draftConfig.correctWords.map((w, idx) => (
                      <span
                        key={`${w.word}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-900"
                      >
                        <span>
                          {w.word} ({w.meaning})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              correctWords: draftConfig.correctWords.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 className="h-3 w-3 text-rose-600" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newCorrectWord.word}
                      onChange={(e) =>
                        setNewCorrectWord({ ...newCorrectWord, word: e.target.value })
                      }
                      placeholder={`Word with ${selectedChar.character}`}
                      className="h-8 flex-1 rounded-lg bg-white px-2.5 text-xs font-bold"
                    />
                    <input
                      value={newCorrectWord.meaning}
                      onChange={(e) =>
                        setNewCorrectWord({ ...newCorrectWord, meaning: e.target.value })
                      }
                      placeholder="Meaning"
                      className="h-8 flex-1 rounded-lg bg-white px-2.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => addWordOption('correct')}
                      className="h-8 rounded-lg bg-emerald-600 px-2.5 text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Distractor Words */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-rose-700">
                    Distractor Words (Do NOT contain &ldquo;{selectedChar.character}&rdquo;)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {draftConfig.distractorWords.map((w, idx) => (
                      <span
                        key={`${w.word}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                      >
                        <span>
                          {w.word} ({w.meaning})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftConfig({
                              ...draftConfig,
                              distractorWords: draftConfig.distractorWords.filter(
                                (_, i) => i !== idx,
                              ),
                            })
                          }
                        >
                          <Trash2 className="h-3 w-3 text-rose-600" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newDistractorWord.word}
                      onChange={(e) =>
                        setNewDistractorWord({ ...newDistractorWord, word: e.target.value })
                      }
                      placeholder="Distractor word"
                      className="h-8 flex-1 rounded-lg bg-white px-2.5 text-xs font-bold"
                    />
                    <input
                      value={newDistractorWord.meaning}
                      onChange={(e) =>
                        setNewDistractorWord({ ...newDistractorWord, meaning: e.target.value })
                      }
                      placeholder="Meaning"
                      className="h-8 flex-1 rounded-lg bg-white px-2.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => addWordOption('distractor')}
                      className="h-8 rounded-lg bg-slate-800 px-2.5 text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Stage 5: Snake board game */}
            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#11183C]">
                <Sparkles className="h-3.5 w-3.5 text-[#58CC02]" />
                5. Snake Board Game — Eat Words With &ldquo;{selectedChar.character}&rdquo;
              </p>
              <p className="text-[11px] text-slate-500">
                The board mixes wrong words with 4 correct words that contain this letter. The
                learner moves the snake to those correct words so the snake eats them.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-emerald-700">
                    4 correct words the snake must eat
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {draftConfig.correctWords.slice(0, 4).map((w) => (
                      <span
                        key={w.word}
                        className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-900"
                      >
                        {w.word}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-rose-700">Wrong words mixed on the board</p>
                  <div className="flex flex-wrap gap-1.5">
                    {draftConfig.distractorWords.slice(0, 5).map((w) => (
                      <span
                        key={w.word}
                        className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700"
                      >
                        {w.word}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="h-10 rounded-xl bg-[#000000] px-6 text-xs font-bold text-white hover:bg-[#6844BF]"
              >
                <Save className="mr-1.5 h-4 w-4" />
                {saveMutation.isPending
                  ? 'Saving...'
                  : `Save "${selectedChar.character}" Lesson & Sync`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
