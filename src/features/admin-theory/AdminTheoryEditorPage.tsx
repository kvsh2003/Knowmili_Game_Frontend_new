import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

type BlockType =
  | 'Heading'
  | 'Paragraph'
  | 'Grammar pattern'
  | 'Vocabulary card'
  | 'Example sentence'
  | 'Translation block'
  | 'Information note'
  | 'Warning';

interface TheoryBlock {
  id: string;
  type: BlockType;
  content: string;
}

const BLOCK_TYPES: BlockType[] = [
  'Heading',
  'Paragraph',
  'Grammar pattern',
  'Vocabulary card',
  'Example sentence',
  'Translation block',
  'Information note',
  'Warning',
];

export function AdminTheoryEditorPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [code, setCode] = useState('TH-N5-01');
  const [title, setTitle] = useState('Topic Particle は (wa)');
  const [category, setCategory] = useState('GRAMMAR');
  const [blocks, setBlocks] = useState<TheoryBlock[]>([
    { id: 'b1', type: 'Heading', content: 'How to use は (wa)' },
    { id: 'b2', type: 'Grammar pattern', content: '[Topic] は [Description] です' },
    { id: 'b3', type: 'Example sentence', content: 'わたしは 学生 です。(I am a student.)' },
  ]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, title, category, blocks, status: 'DRAFT' }),
      });
      if (!res.ok) throw new Error('Failed to save theory');
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin-theory'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      void navigate('/admin/theory');
    },
  });

  const addBlock = (type: BlockType) => {
    setBlocks((prev) => [...prev, { id: `b-${Date.now()}`, type, content: '' }]);
  };

  const moveBlock = (idx: number, delta: -1 | 1) => {
    setBlocks((prev) => {
      const next = [...prev];
      const target = idx + delta;
      if (target < 0 || target >= next.length) return prev;
      const [item] = next.splice(idx, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Block-Based Theory Editor</h1>
          <p className="text-xs text-slate-500">
            Structured, sanitized content blocks stored as validated JSON.
          </p>
        </div>
        <Button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="rounded-xl bg-[#000000] text-xs font-bold text-white"
        >
          <Save className="mr-1.5 h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save Theory Draft'}
        </Button>
      </div>

      <div className="grid gap-4 rounded-2xl  -slate-200 bg-white p-5 sm:grid-cols-3">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Theory Code"
          className="h-10 rounded-xl  -slate-200 px-3 text-xs"
        />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Theory Title"
          className="h-10 rounded-xl  -slate-200 px-3 text-xs"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-10 rounded-xl  -slate-200 px-3 text-xs"
        >
          <option value="GRAMMAR">GRAMMAR</option>
          <option value="VOCABULARY">VOCABULARY</option>
          <option value="HIRAGANA">HIRAGANA</option>
          <option value="KATAKANA">KATAKANA</option>
          <option value="KANJI">KANJI</option>
          <option value="CONVERSATION">CONVERSATION</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {BLOCK_TYPES.map((bt) => (
          <button
            key={bt}
            type="button"
            onClick={() => addBlock(bt)}
            className="inline-flex items-center gap-1 rounded-full  -black/15 bg-white px-3 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#F6FDE8]"
          >
            <Plus className="h-3.5 w-3.5" />
            {bt}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {blocks.map((block, idx) => (
          <div
            key={block.id}
            className="rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded bg-[#F6FDE8] px-2 py-0.5 text-[10px] font-bold text-[#000000]">
                {block.type}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveBlock(idx, -1)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveBlock(idx, 1)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBlocks((prev) => prev.filter((b) => b.id !== block.id))}
                  className="rounded p-1 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={block.content}
              onChange={(e) =>
                setBlocks((prev) =>
                  prev.map((b) => (b.id === block.id ? { ...b, content: e.target.value } : b)),
                )
              }
              className="w-full rounded-xl  -slate-200 p-2.5 text-xs"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
