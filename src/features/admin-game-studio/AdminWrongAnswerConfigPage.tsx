import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Brain,
  CheckCircle2,
  Clock,
  HeartOff,
  Inbox,
  RotateCcw,
  Save,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import {
  DEFAULT_WRONG_ANSWER_CONFIG,
  broadcastEconomyUpdate,
  type WrongAnswerConfigRecord,
} from '@/features/economy/economyShared';

export function AdminWrongAnswerConfigPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<WrongAnswerConfigRecord>(DEFAULT_WRONG_ANSWER_CONFIG);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: savedConfig, isFetched } = useQuery<WrongAnswerConfigRecord>({
    queryKey: ['admin-wrong-answer-config'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/wrong-answer-config`, {
        cache: 'no-store',
      });
      if (!res.ok) return DEFAULT_WRONG_ANSWER_CONFIG;
      return (await res.json()) as WrongAnswerConfigRecord;
    },
  });

  useEffect(() => {
    if (isFetched && savedConfig) {
      setForm(savedConfig);
    }
  }, [isFetched, savedConfig]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/wrong-answer-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enableEndLessonMistakeReplay: form.enableEndLessonMistakeReplay,
          deductHeartDuringReplay: form.deductHeartDuringReplay,
          autoSaveToMistakesInbox: form.autoSaveToMistakesInbox,
          scheduleSpacedRepetition: form.scheduleSpacedRepetition,
          srsBox1Hours: form.srsBox1Hours,
          srsBox2Hours: form.srsBox2Hours,
          srsBox3Hours: form.srsBox3Hours,
          masteryStreakTarget: form.masteryStreakTarget,
        }),
      });
      if (!res.ok) throw new Error('Failed to save Mistake Replay & Spaced Repetition rules.');
      return (await res.json()) as WrongAnswerConfigRecord;
    },
    onSuccess: async (saved) => {
      setForm(saved);
      broadcastEconomyUpdate();
      await queryClient.invalidateQueries({ queryKey: ['admin-wrong-answer-config'] });
      setFeedback({
        type: 'success',
        text: 'Saved live Mistake Replay, Personal Mistakes Inbox, and Spaced Repetition rules!',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  return (
    <div className="space-y-6 pb-12">
      <section className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#11183C] via-[#1E1B4B] to-[#0B5FFF] p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-extrabold tracking-wide text-[#ADFF2F]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>GAME CONFIGURATION • MISTAKE REPLAY &amp; SPACED REPETITION</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Wrong Answer Behavior, Mistake Replay &amp; SRS Studio
            </h1>
            <p className="max-w-2xl text-sm font-medium text-white/85">
              Configure Duolingo-style end-of-lesson Mistake Replay (&ldquo;Let&apos;s fix the ones
              you missed!&rdquo;), Personal Mistakes Inbox capture, and Spaced Repetition (SRS)
              review intervals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setForm(DEFAULT_WRONG_ANSWER_CONFIG)}
              className="rounded-2xl border-white/25 bg-white/10 text-xs font-extrabold text-white hover:bg-white/20"
            >
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Reset Defaults
            </Button>
            <Button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="rounded-2xl bg-[#ADFF2F] px-5 text-xs font-black text-black shadow-md hover:bg-[#9ef01a]"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save Behavior Rules'}
            </Button>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-extrabold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Panel 1: In-Lesson Mistake Replay & Inbox Toggles */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <Inbox className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                End-of-Lesson Mistake Replay &amp; Inbox
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Require fixing missed questions before unlocking a lesson node
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-xs font-black text-slate-900">
                  Replay Missed Questions at End of Lesson (&ldquo;Let&apos;s fix the ones you
                  missed!&rdquo;)
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Students must answer every missed question correctly at the end before the node
                  completes.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.enableEndLessonMistakeReplay}
                onChange={(e) =>
                  setForm((p) => ({ ...p, enableEndLessonMistakeReplay: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-[#58CC02]"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-black text-slate-900">
                  <HeartOff className="h-3.5 w-3.5 text-rose-500" />
                  Deduct Extra Hearts During End-of-Lesson Replay
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Recommended OFF (Duolingo default): only deduct Hearts during the main pass, not
                  during recovery replay.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.deductHeartDuringReplay}
                onChange={(e) =>
                  setForm((p) => ({ ...p, deductHeartDuringReplay: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-rose-600"
              />
            </label>

            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-xs font-black text-slate-900">
                  Auto-Save Missed Questions &amp; Weak Words to Personal Mistakes Inbox
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Captures Multiple Choice, Sentence Builder, Matching Pairs, Listening, and
                  True/False misses into the user&apos;s Practice section.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.autoSaveToMistakesInbox}
                onChange={(e) =>
                  setForm((p) => ({ ...p, autoSaveToMistakesInbox: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-[#58CC02]"
              />
            </label>
          </div>
        </section>

        {/* Panel 2: Spaced Repetition Intervals */}
        <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-100 text-[#7C3AED]">
              <Brain className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                Spaced Repetition (SRS) Schedule
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Graduated review intervals before a weak item becomes Mastered
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <p className="text-xs font-black text-slate-900">
                  Enable Multi-Stage Spaced Repetition Scheduling
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  Items advance through Box 1 → Box 2 → Box 3 on consecutive correct reviews.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.scheduleSpacedRepetition}
                onChange={(e) =>
                  setForm((p) => ({ ...p, scheduleSpacedRepetition: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-[#7C3AED]"
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-slate-700">
                  <Clock className="h-3 w-3 text-[#0B5FFF]" />
                  Box 1 (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.srsBox1Hours}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      srsBox1Hours: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-slate-700">
                  <Clock className="h-3 w-3 text-[#7C3AED]" />
                  Box 2 (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.srsBox2Hours}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      srsBox2Hours: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-extrabold text-slate-700">
                  <Clock className="h-3 w-3 text-[#58CC02]" />
                  Box 3 (Hours)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.srsBox3Hours}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      srsBox3Hours: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-extrabold text-slate-700">
                Consecutive Correct Reviews Required for &ldquo;Mastered&rdquo; Status
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.masteryStreakTarget}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    masteryStreakTarget: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-black text-slate-900 outline-none focus:border-black focus:bg-white"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
