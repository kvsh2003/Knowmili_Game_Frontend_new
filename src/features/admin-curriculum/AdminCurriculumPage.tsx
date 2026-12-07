import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FolderTree, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TreeNode {
  id: string;
  level: 'Course' | 'Subject' | 'Chapter' | 'Unit' | 'Lesson';
  title: string;
  children: TreeNode[];
}

const INITIAL_TREE: TreeNode[] = [
  {
    id: 'c-n5',
    level: 'Course',
    title: 'JLPT N5 Foundation',
    children: [
      {
        id: 's-gram',
        level: 'Subject',
        title: 'Grammar & Sentence Structure',
        children: [
          {
            id: 'ch-1',
            level: 'Chapter',
            title: 'Chapter 1: Particles & Copula',
            children: [
              {
                id: 'u-1',
                level: 'Unit',
                title: 'Unit 1.1: は (wa) & です',
                children: [
                  {
                    id: 'l-1',
                    level: 'Lesson',
                    title: 'Lesson 1: Self Introduction',
                    children: [],
                  },
                  {
                    id: 'l-2',
                    level: 'Lesson',
                    title: 'Lesson 2: Nationality & Occupation',
                    children: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

export function AdminCurriculumPage({
  focusLevel = 'Curriculum Builder',
}: {
  focusLevel?: string;
}) {
  const [tree, setTree] = useState<TreeNode[]>(INITIAL_TREE);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    'c-n5': true,
    's-gram': true,
    'ch-1': true,
    'u-1': true,
  });

  const toggle = (id: string) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const moveLesson = (unitId: string, index: number, delta: -1 | 1) => {
    setTree((prev) =>
      prev.map((c) => ({
        ...c,
        children: c.children.map((s) => ({
          ...s,
          children: s.children.map((ch) => ({
            ...ch,
            children: ch.children.map((u) => {
              if (u.id !== unitId) return u;
              const next = [...u.children];
              const target = index + delta;
              if (target < 0 || target >= next.length) return u;
              const [moved] = next.splice(index, 1);
              if (moved) next.splice(target, 0, moved);
              return { ...u, children: next };
            }),
          })),
        })),
      })),
    );
  };

  const renderNode = (node: TreeNode, depth = 0, parentUnitId?: string, idx = 0) => {
    const isOpen = expanded[node.id] ?? false;
    return (
      <div key={node.id} style={{ marginLeft: depth * 18 }} className="mt-1.5">
        <div className="flex items-center justify-between rounded-xl  -slate-200 bg-white px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            {node.children.length > 0 ? (
              <button type="button" onClick={() => toggle(node.id)} className="text-slate-500">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
            ) : (
              <span className="w-4" />
            )}
            <span className="rounded bg-[#F6FDE8] px-2 py-0.5 text-[10px] font-bold text-[#000000]">
              {node.level}
            </span>
            <span className="font-bold text-slate-900">{node.title}</span>
          </div>

          {node.level === 'Lesson' && parentUnitId && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => moveLesson(parentUnitId, idx, -1)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveLesson(parentUnitId, idx, 1)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {isOpen &&
          node.children.map((child, childIdx) =>
            renderNode(child, depth + 1, node.level === 'Unit' ? node.id : undefined, childIdx),
          )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#000000]">
            <FolderTree className="h-4 w-4" />
            <span>Hierarchical Curriculum Tree</span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">{focusLevel}</h1>
          <p className="text-xs text-slate-500">
            Course Category &rarr; Course &rarr; Subject &rarr; Chapter &rarr; Unit &rarr; Lesson
          </p>
        </div>

        <Button className="rounded-xl bg-[#000000] text-xs font-bold text-white">
          <Plus className="mr-1.5 h-4 w-4" />
          Add Curriculum Node
        </Button>
      </div>

      <div>{tree.map((node) => renderNode(node))}</div>
    </div>
  );
}
