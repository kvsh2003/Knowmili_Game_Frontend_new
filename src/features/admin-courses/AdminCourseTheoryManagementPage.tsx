import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  FileText,
  Lightbulb,
  Plus,
  Save,
  Table2,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

type TheoryBlock =
  | {
      id: string;
      type: 'paragraph';
      heading?: string;
      text: string;
    }
  | {
      id: string;
      type: 'table';
      title?: string;
      headers: string[];
      rows: string[][];
    }
  | {
      id: string;
      type: 'callout';
      label?: string;
      text: string;
    };

interface QuestionTheory {
  title: string;
  summary?: string;
  blocks: TheoryBlock[];
}

interface ExamQuestionItem {
  id: string;
  structure: string;
  prompt: string;
  japaneseText?: string;
  theory?: QuestionTheory;
}

interface ExamLevelOption {
  id: string;
  subCategoryId: string;
  subCategoryTitle: string;
  levelNumber: number;
  levelTitle: string;
  questions: ExamQuestionItem[];
}

const EMPTY_THEORY: QuestionTheory = {
  title: '',
  summary: '',
  blocks: [],
};

export function AdminCourseTheoryManagementPage() {
  const queryClient = useQueryClient();

  const { data: examLevels = [], isFetched } = useQuery<ExamLevelOption[]>({
    queryKey: ['admin-exam-levels'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`);
      if (!res.ok) throw new Error('Failed to load exam levels');
      return (await res.json()) as ExamLevelOption[];
    },
  });

  const [selectedLevelId, setSelectedLevelId] = useState('');
  const [selectedQuestionId, setSelectedQuestionId] = useState('');
  const [theory, setTheory] = useState<QuestionTheory>(EMPTY_THEORY);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const selectedLevel = useMemo(
    () => examLevels.find((lvl) => lvl.id === selectedLevelId) ?? null,
    [examLevels, selectedLevelId],
  );

  const levelQuestions = useMemo(() => selectedLevel?.questions ?? [], [selectedLevel]);

  const selectedQuestion = useMemo(
    () => levelQuestions.find((q) => q.id === selectedQuestionId) ?? null,
    [levelQuestions, selectedQuestionId],
  );

  const loadQuestionTheory = (q: ExamQuestionItem | null) => {
    setSavedNotice(null);
    setSaveError(null);
    if (q?.theory && (q.theory.title || q.theory.summary || q.theory.blocks?.length)) {
      setTheory({
        title: q.theory.title ?? '',
        summary: q.theory.summary ?? '',
        blocks: q.theory.blocks ?? [],
      });
    } else {
      setTheory({
        title: q ? `Theory: ${q.prompt.slice(0, 60)}` : '',
        summary: '',
        blocks: [],
      });
    }
  };

  useEffect(() => {
    if (!isFetched || examLevels.length === 0) return;
    if (!selectedLevelId) {
      const firstLevel = examLevels[0];
      if (!firstLevel) return;
      setSelectedLevelId(firstLevel.id);
      const firstQ = firstLevel.questions?.[0] ?? null;
      setSelectedQuestionId(firstQ?.id ?? '');
      loadQuestionTheory(firstQ);
    }
  }, [examLevels, isFetched, selectedLevelId]);

  const handleSelectLevel = (lvlId: string) => {
    setSelectedLevelId(lvlId);
    const lvl = examLevels.find((l) => l.id === lvlId);
    const firstQ = lvl?.questions?.[0] ?? null;
    setSelectedQuestionId(firstQ?.id ?? '');
    loadQuestionTheory(firstQ);
  };

  const handleSelectQuestion = (qId: string) => {
    setSelectedQuestionId(qId);
    const q = levelQuestions.find((item) => item.id === qId) ?? null;
    loadQuestionTheory(q);
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: QuestionTheory) => {
      if (!selectedLevelId || !selectedQuestionId) {
        throw new Error('Please select an Exam Level and Question first.');
      }
      setSaveError(null);
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels/question-theory`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examLevelId: selectedLevelId,
          questionId: selectedQuestionId,
          theory: payload,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Failed to save theory (HTTP ${res.status})`);
      }
      return res.json();
    },
    onSuccess: async () => {
      setSavedNotice('Theory document saved and linked to this question!');
      await queryClient.invalidateQueries({ queryKey: ['admin-exam-levels'] });
      await queryClient.invalidateQueries({ queryKey: ['catalog-exam-levels'] });
    },
    onError: (err: Error) => {
      setSaveError(err.message);
    },
  });

  const addParagraphBlock = () => {
    setTheory((prev) => ({
      ...prev,
      blocks: [
        ...prev.blocks,
        { id: `blk-${Date.now()}`, type: 'paragraph', heading: '', text: '' },
      ],
    }));
  };

  const addTableBlock = () => {
    setTheory((prev) => ({
      ...prev,
      blocks: [
        ...prev.blocks,
        {
          id: `blk-${Date.now()}`,
          type: 'table',
          title: 'Grammar / Vocabulary Table',
          headers: ['Pattern / Word', 'Meaning', 'Example'],
          rows: [['', '', '']],
        },
      ],
    }));
  };

  const addCalloutBlock = () => {
    setTheory((prev) => ({
      ...prev,
      blocks: [
        ...prev.blocks,
        { id: `blk-${Date.now()}`, type: 'callout', label: 'Key Tip / Example', text: '' },
      ],
    }));
  };

  const updateBlock = (blockId: string, updater: (block: TheoryBlock) => TheoryBlock) => {
    setTheory((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === blockId ? updater(b) : b)),
    }));
  };

  const moveBlock = (idx: number, delta: -1 | 1) => {
    setTheory((prev) => {
      const next = [...prev.blocks];
      const target = idx + delta;
      if (target < 0 || target >= next.length) return prev;
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return { ...prev, blocks: next };
    });
  };

  const deleteBlock = (blockId: string) => {
    setTheory((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Theory Management</h1>
          <p className="text-sm text-slate-500">
            Write complete theory documents with paragraphs, tables, and examples for any exam
            question so students can review the theory while answering.
          </p>
        </div>

        <Button
          onClick={() => saveMutation.mutate(theory)}
          disabled={saveMutation.isPending || !selectedQuestionId}
          className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
        >
          <Save className="mr-1.5 h-4 w-4" />
          {saveMutation.isPending ? 'Saving Theory...' : 'Save Theory Document'}
        </Button>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-2xl  -emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {saveError && (
        <div className="rounded-2xl  -rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      {/* Step 1: Select Exam Level & Question */}
      <div className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
          1. Select Exam Level &amp; Question
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-700">Exam Level</label>
            <select
              value={selectedLevelId}
              onChange={(e) => handleSelectLevel(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              <option value="">-- Select Exam Level --</option>
              {examLevels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.subCategoryTitle || 'Sub-Category'} — Level {lvl.levelNumber}:{' '}
                  {lvl.levelTitle} ({lvl.questions?.length ?? 0} Qs)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Question</label>
            <select
              value={selectedQuestionId}
              onChange={(e) => handleSelectQuestion(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              <option value="">-- Select Question --</option>
              {levelQuestions.map((q, idx) => {
                const hasTheory = Boolean(
                  q.theory && (q.theory.title || q.theory.summary || q.theory.blocks?.length),
                );
                return (
                  <option key={q.id} value={q.id}>
                    Q{idx + 1} [{q.structure}] {q.prompt.slice(0, 50)}{' '}
                    {hasTheory ? '✓ (Theory Added)' : ''}
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {selectedQuestion && (
          <div className="rounded-xl  -black/10 bg-[#F6FDE8] px-4 py-3 text-xs">
            <span className="font-extrabold text-[#000000]">Selected Question: </span>
            <span className="font-bold text-[#11183C]">{selectedQuestion.prompt}</span>
            {selectedQuestion.japaneseText && (
              <span className="ml-2 rounded bg-white px-2 py-0.5 font-bold text-slate-700">
                {selectedQuestion.japaneseText}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Step 2: Document Builder & Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Document Builder */}
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              2. Build Theory Document
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={addParagraphBlock}
                className="inline-flex items-center gap-1 rounded-lg  -slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover: hover:text-[#000000]"
              >
                <FileText className="h-3 w-3" />+ Paragraph
              </button>
              <button
                type="button"
                onClick={addTableBlock}
                className="inline-flex items-center gap-1 rounded-lg  -slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover: hover:text-[#000000]"
              >
                <Table2 className="h-3 w-3" />+ Table
              </button>
              <button
                type="button"
                onClick={addCalloutBlock}
                className="inline-flex items-center gap-1 rounded-lg  -slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover: hover:text-[#000000]"
              >
                <Lightbulb className="h-3 w-3" />+ Example / Note
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Document Title</label>
            <input
              value={theory.title}
              onChange={(e) => setTheory({ ...theory, title: e.target.value })}
              placeholder="e.g. Topic Particle は (wa) — Complete Guide"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Quick Summary (optional)</label>
            <textarea
              rows={2}
              value={theory.summary ?? ''}
              onChange={(e) => setTheory({ ...theory, summary: e.target.value })}
              placeholder="Short 1-2 line overview shown at the top of the theory card..."
              className="mt-1 w-full rounded-xl  -slate-200 p-3 text-xs"
            />
          </div>

          {/* Blocks */}
          {theory.blocks.length === 0 ? (
            <div className="rounded-xl  -dashed -slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
              Click <strong>+ Paragraph</strong>, <strong>+ Table</strong>, or{' '}
              <strong>+ Example / Note</strong> above to compose your theory document.
            </div>
          ) : (
            <div className="space-y-4">
              {theory.blocks.map((block, idx) => (
                <div key={block.id} className="rounded-xl  -slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
                      {block.type === 'paragraph'
                        ? 'Paragraph Block'
                        : block.type === 'table'
                          ? 'Table Block'
                          : 'Example / Note Block'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, -1)}
                        className="rounded p-1 text-slate-400 hover:bg-white"
                        aria-label="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, 1)}
                        className="rounded p-1 text-slate-400 hover:bg-white"
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBlock(block.id)}
                        className="rounded p-1 text-[#EA596F] hover:bg-white"
                        aria-label="Delete block"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {block.type === 'paragraph' && (
                    <div className="space-y-2">
                      <input
                        value={block.heading ?? ''}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'paragraph' ? { ...b, heading: e.target.value } : b,
                          )
                        }
                        placeholder="Section Heading (optional)"
                        className="h-9 w-full rounded-lg  -slate-200 bg-white px-3 text-xs font-bold"
                      />
                      <textarea
                        rows={4}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'paragraph' ? { ...b, text: e.target.value } : b,
                          )
                        }
                        placeholder="Write detailed explanation paragraph..."
                        className="w-full rounded-lg  -slate-200 bg-white p-3 text-xs leading-relaxed"
                      />
                    </div>
                  )}

                  {block.type === 'callout' && (
                    <div className="space-y-2">
                      <input
                        value={block.label ?? ''}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, label: e.target.value } : b,
                          )
                        }
                        placeholder="Label (e.g. Example, Important Rule)"
                        className="h-9 w-full rounded-lg  -slate-200 bg-white px-3 text-xs font-bold"
                      />
                      <textarea
                        rows={3}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, text: e.target.value } : b,
                          )
                        }
                        placeholder="Example sentence or memory tip..."
                        className="w-full rounded-lg  -slate-200 bg-white p-3 text-xs"
                      />
                    </div>
                  )}

                  {block.type === 'table' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          value={block.title ?? ''}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'table' ? { ...b, title: e.target.value } : b,
                            )
                          }
                          placeholder="Table Title"
                          className="h-8 flex-1 rounded-lg  -slate-200 bg-white px-2.5 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) => {
                              if (b.type !== 'table') return b;
                              return {
                                ...b,
                                headers: [...b.headers, `Column ${b.headers.length + 1}`],
                                rows: b.rows.map((r) => [...r, '']),
                              };
                            })
                          }
                          className="rounded-lg  -slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#000000]"
                        >
                          + Col
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(block.id, (b) => {
                              if (b.type !== 'table') return b;
                              return {
                                ...b,
                                rows: [...b.rows, b.headers.map(() => '')],
                              };
                            })
                          }
                          className="rounded-lg  -slate-200 bg-white px-2 py-1 text-[11px] font-bold text-[#0B5FFF]"
                        >
                          <Plus className="inline h-3 w-3" /> Row
                        </button>
                      </div>

                      <div className="overflow-x-auto rounded-lg  -slate-200 bg-white">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-100">
                            <tr>
                              {block.headers.map((h, cIdx) => (
                                <th key={cIdx} className="p-1.5">
                                  <input
                                    value={h}
                                    onChange={(e) =>
                                      updateBlock(block.id, (b) => {
                                        if (b.type !== 'table') return b;
                                        const nextHeaders = [...b.headers];
                                        nextHeaders[cIdx] = e.target.value;
                                        return { ...b, headers: nextHeaders };
                                      })
                                    }
                                    className="h-7 w-full rounded  -slate-200 bg-white px-2 text-[11px] font-bold"
                                  />
                                </th>
                              ))}
                              <th className="w-8" />
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="-t -slate-100">
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="p-1.5">
                                    <input
                                      value={cell}
                                      onChange={(e) =>
                                        updateBlock(block.id, (b) => {
                                          if (b.type !== 'table') return b;
                                          const nextRows = b.rows.map((r, ri) =>
                                            ri === rIdx
                                              ? r.map((val, ci) =>
                                                  ci === cIdx ? e.target.value : val,
                                                )
                                              : r,
                                          );
                                          return { ...b, rows: nextRows };
                                        })
                                      }
                                      className="h-7 w-full rounded  -slate-200 px-2 text-[11px]"
                                    />
                                  </td>
                                ))}
                                <td className="p-1 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBlock(block.id, (b) => {
                                        if (b.type !== 'table') return b;
                                        return {
                                          ...b,
                                          rows: b.rows.filter((_, ri) => ri !== rIdx),
                                        };
                                      })
                                    }
                                    className="text-rose-500 hover:text-rose-700"
                                    aria-label="Delete row"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Student Theory Document Preview */}
        <div className="space-y-4 rounded-3xl  -black/10 bg-gradient-to-b from-[#F6FDE8] to-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between -b -black/10 pb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              <BookOpen className="h-4 w-4" />
              Student Theory Document Preview
            </span>
          </div>

          <div className="rounded-2xl  -slate-200 bg-white p-6 shadow-md shadow-black/5 space-y-5">
            <div>
              <h3 className="text-xl font-extrabold text-[#11183C]">
                {theory.title || 'Theory Document Title'}
              </h3>
              {theory.summary && (
                <p className="mt-1.5 text-xs leading-relaxed text-[#5A6282]">{theory.summary}</p>
              )}
            </div>

            {theory.blocks.map((block) => {
              if (block.type === 'paragraph') {
                return (
                  <div key={block.id} className="space-y-1.5">
                    {block.heading && (
                      <h4 className="text-sm font-extrabold text-[#11183C]">{block.heading}</h4>
                    )}
                    <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
                      {block.text}
                    </p>
                  </div>
                );
              }

              if (block.type === 'callout') {
                return (
                  <div
                    key={block.id}
                    className="rounded-xl  -black/15 bg-[#F6FDE8] p-3.5 space-y-1"
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
                      {block.label || 'Note'}
                    </p>
                    <p className="whitespace-pre-line text-xs text-[#11183C]">{block.text}</p>
                  </div>
                );
              }

              return (
                <div key={block.id} className="space-y-2">
                  {block.title && (
                    <h4 className="text-xs font-extrabold text-[#11183C]">{block.title}</h4>
                  )}
                  <div className="overflow-x-auto rounded-xl  -slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#ADFF2F] text-[#11183C]">
                        <tr>
                          {block.headers.map((h, i) => (
                            <th key={i} className="px-3 py-2 font-extrabold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {block.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 text-slate-700">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
