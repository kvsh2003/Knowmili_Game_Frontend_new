import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getQuestionRenderer } from '@/features/question-renderers/registry';
import { env } from '@/config/env';

const MVP_MECHANICS = [
  'MULTIPLE_CHOICE',
  'IMAGE_SELECTION',
  'MATCHING_PAIRS',
  'SENTENCE_BUILDING',
  'FILL_IN_BLANKS',
  'LISTENING',
  'TRUE_OR_FALSE',
  'TRANSLATION_TYPING',
] as const;

export function AdminQuestionBuilderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [code, setCode] = useState('Q-N5-NEW-01');
  const [courseCode, setCourseCode] = useState('JLPT_N5');
  const [questionType, setQuestionType] = useState<string>('MULTIPLE_CHOICE');
  const [difficulty, setDifficulty] = useState(1);
  const [instruction, setInstruction] = useState('Select the correct topic particle.');
  const [promptTitle, setPromptTitle] = useState('わたし（　）学生です。');
  const [optionA, setOptionA] = useState('を (o)');
  const [optionB, setOptionB] = useState('は (wa)');
  const [correctKey, setCorrectKey] = useState('B');
  const [nativeEn, setNativeEn] = useState('I am a student.');
  const [nativeSi, setNativeSi] = useState('මම ශිෂ්‍යයෙක්මි.');
  const [whyIncorrect, setWhyIncorrect] = useState('を marks a direct object, not the topic.');
  const [previewAnswer, setPreviewAnswer] = useState<unknown>(null);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          questionType,
          courseCode,
          difficulty,
          instruction,
          promptJson: { title: promptTitle },
          answerKeyJson: { correctOptionKey: correctKey },
          explanationJson: {
            nativeTranslationEn: nativeEn,
            nativeTranslationSi: nativeSi,
            whyIncorrectExplanation: whyIncorrect,
          },
          status: 'DRAFT',
        }),
      });
      if (!res.ok) throw new Error('Failed to save question');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void navigate('/admin/questions');
    },
  });

  const PreviewRenderer = getQuestionRenderer(questionType);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Dynamic Question Builder</h1>
          <p className="text-xs text-slate-500">
            Three-area workspace with live student preview using the universal renderer registry.
          </p>
        </div>
        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
        >
          <Save className="mr-1.5 h-4 w-4" />
          {saveMutation.isPending ? 'Saving Draft...' : 'Save Draft'}
        </Button>
      </div>

      {/* 3-Area Desktop Layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Academic & Mechanic Configuration */}
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            A &amp; B. Config &amp; Mechanic
          </h2>

          <div>
            <label className="text-xs font-bold text-slate-700">Question Code</label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Course</label>
            <input
              value={courseCode}
              onChange={(e) => setCourseCode(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Question Mechanic</label>
            <select
              value={questionType}
              onChange={(e) => setQuestionType(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            >
              {MVP_MECHANICS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Difficulty (1–5)</label>
            <input
              type="number"
              min={1}
              max={5}
              value={difficulty}
              onChange={(e) => setDifficulty(Number(e.target.value))}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>
        </div>

        {/* Center: Dynamic Content, Answer & Explanations */}
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 lg:col-span-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            C–F. Content, Answers &amp; Explanations
          </h2>

          <div>
            <label className="text-xs font-bold text-slate-700">Localized Instruction</label>
            <input
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Prompt Text</label>
            <input
              value={promptTitle}
              onChange={(e) => setPromptTitle(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Option A</label>
              <input
                value={optionA}
                onChange={(e) => setOptionA(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Option B</label>
              <input
                value={optionB}
                onChange={(e) => setOptionB(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Correct Answer Key</label>
            <select
              value={correctKey}
              onChange={(e) => setCorrectKey(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
            >
              <option value="A">Option A</option>
              <option value="B">Option B</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Meaning (English)</label>
              <input
                value={nativeEn}
                onChange={(e) => setNativeEn(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Meaning (Sinhala)</label>
              <input
                value={nativeSi}
                onChange={(e) => setNativeSi(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">
              Why Incorrect Option Is Wrong
            </label>
            <textarea
              rows={2}
              value={whyIncorrect}
              onChange={(e) => setWhyIncorrect(e.target.value)}
              className="mt-1 w-full rounded-xl  -slate-200 p-3 text-xs"
            />
          </div>
        </div>

        {/* Right: Live Student Preview */}
        <div className="rounded-2xl  -black/15 bg-[#F6FDE8] p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              Live Student Preview
            </h2>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-slate-500">
              Sandbox Mode
            </span>
          </div>

          <div className="mt-4 rounded-2xl  -black/10 bg-white p-4">
            <p className="text-sm font-extrabold text-[#11183C]">{instruction}</p>
            <p className="mt-2 rounded-xl bg-slate-50 p-3 text-base font-bold text-[#11183C]">
              {promptTitle}
            </p>
            <div className="mt-4">
              {PreviewRenderer ? (
                <PreviewRenderer
                  questionId="preview"
                  questionType={questionType}
                  prompt={{
                    title: promptTitle,
                    tokens: ['わたし', 'は', '学生', 'です'],
                    sentenceTemplate: promptTitle,
                    left: ['わたし', '学生'],
                    right: ['I', 'Student'],
                  }}
                  options={[
                    { id: 'pa', optionKey: 'A', content: { label: optionA } },
                    { id: 'pb', optionKey: 'B', content: { label: optionB } },
                  ]}
                  selectedValue={previewAnswer}
                  onChange={setPreviewAnswer}
                />
              ) : (
                <p className="text-xs text-slate-500">No preview renderer for this mechanic.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
