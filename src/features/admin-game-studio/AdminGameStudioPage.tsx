import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface SequenceStep {
  id: string;
  stepType: string;
  label: string;
  required: boolean;
}

const STEP_TYPES = [
  'THEORY_INTRO',
  'VOCABULARY_INTRO',
  'FLASHCARD_ACTIVITY',
  'INTERACTIVE_QUESTION',
  'LISTENING_ACTIVITY',
  'DYNAMIC_MISTAKE_REVIEW',
  'LESSON_COMPLETION',
] as const;

export function AdminGameStudioPage({
  sectionTitle = 'Lesson Sequence Builder',
}: {
  sectionTitle?: string;
}) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('GAME-N5-L1');
  const [title, setTitle] = useState('JLPT N5 Lesson 1 — Greetings');
  const [courseCode, setCourseCode] = useState('JLPT_N5');
  const [steps, setSteps] = useState<SequenceStep[]>([
    { id: 's1', stepType: 'THEORY_INTRO', label: 'Theory: Topic Particle は', required: true },
    {
      id: 's2',
      stepType: 'INTERACTIVE_QUESTION',
      label: 'Multiple Choice: わたしは学生です',
      required: true,
    },
    {
      id: 's3',
      stepType: 'DYNAMIC_MISTAKE_REVIEW',
      label: 'Review Incorrect Answers',
      required: true,
    },
    { id: 's4', stepType: 'LESSON_COMPLETION', label: 'XP & Streak Summary', required: true },
  ]);
  const [selectedId, setSelectedId] = useState<string>('s1');
  const [wrongAnswerBehavior, setWrongAnswerBehavior] = useState({
    showCorrectAnswer: true,
    showNativeExplanation: true,
    showWhyIncorrect: true,
    showRelatedTheory: true,
    deductHeart: true,
    allowRetry: true,
    addToMistakeReview: true,
    scheduleSpacedRepetition: true,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/game-sequences`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          title,
          courseCode,
          steps,
          wrongAnswerBehavior,
          status: 'DRAFT',
        }),
      });
      if (!res.ok) throw new Error('Failed to save game sequence');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
    },
  });

  const moveStep = (idx: number, delta: -1 | 1) => {
    setSteps((prev) => {
      const next = [...prev];
      const target = idx + delta;
      if (target < 0 || target >= next.length) return prev;
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
  };

  const selectedStep = steps.find((s) => s.id === selectedId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{sectionTitle}</h1>
        <p className="text-xs text-slate-500">
          Configure universal lesson steps, sequence ordering, and wrong-answer behavior.
        </p>
      </div>
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl  -slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="h-9 w-36 rounded-xl  -slate-200 px-3 text-xs font-bold"
          />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 w-64 rounded-xl  -slate-200 px-3 text-xs font-bold"
          />
          <input
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value)}
            className="h-9 w-28 rounded-xl  -slate-200 px-3 text-xs"
          />
        </div>

        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
        >
          <Save className="mr-1.5 h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save Sequence'}
        </Button>
      </div>

      {/* 3-Panel Game Studio */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Step Library */}
        <div className="space-y-3 rounded-2xl  -slate-200 bg-white p-4 lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            Step Library
          </h2>
          <div className="space-y-1.5">
            {STEP_TYPES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() =>
                  setSteps((prev) => [
                    ...prev,
                    {
                      id: `s-${Date.now()}`,
                      stepType: st,
                      label: st.replace(/_/g, ' '),
                      required: true,
                    },
                  ])
                }
                className="flex w-full items-center justify-between rounded-xl  -slate-200 px-3 py-2 text-left text-[11px] font-bold text-slate-700 hover: hover:bg-[#F6FDE8]"
              >
                <span>{st}</span>
                <Plus className="h-3.5 w-3.5 text-[#000000]" />
              </button>
            ))}
          </div>
        </div>

        {/* Center: Ordered Lesson Sequence Timeline */}
        <div className="space-y-3 rounded-2xl  -slate-200 bg-white p-4 lg:col-span-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            Lesson Sequence Timeline ({steps.length} steps)
          </h2>

          <div className="space-y-2">
            {steps.map((step, idx) => (
              <div
                key={step.id}
                onClick={() => setSelectedId(step.id)}
                className={`flex cursor-pointer items-center justify-between rounded-xl  p-3 transition ${
                  selectedId === step.id ? ' bg-[#F6FDE8]' : '-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div>
                  <span className="text-[10px] font-extrabold text-[#000000]">
                    STEP {idx + 1} • {step.stepType}
                  </span>
                  <p className="text-xs font-bold text-slate-900">{step.label}</p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveStep(idx, -1);
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-white"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveStep(idx, 1);
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-white"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSteps((prev) => prev.filter((s) => s.id !== step.id));
                    }}
                    className="rounded p-1 text-rose-500 hover:bg-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Selected Step & Configurable Wrong Answer Behavior */}
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-4 lg:col-span-4">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            Step Properties &amp; Wrong Answer Rules
          </h2>

          {selectedStep && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3">
              <label className="text-[11px] font-bold text-slate-600">Step Label</label>
              <input
                value={selectedStep.label}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((s) =>
                      s.id === selectedStep.id ? { ...s, label: e.target.value } : s,
                    ),
                  )
                }
                className="h-9 w-full rounded-lg  -slate-200 bg-white px-2.5 text-xs"
              />
            </div>
          )}

          <div className="space-y-2 -t -slate-100 pt-3">
            <p className="text-xs font-extrabold text-slate-800">Wrong Answer Behavior</p>
            {Object.entries(wrongAnswerBehavior).map(([key, val]) => (
              <label key={key} className="flex items-center justify-between text-xs text-slate-700">
                <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) =>
                    setWrongAnswerBehavior((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#000000]"
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
