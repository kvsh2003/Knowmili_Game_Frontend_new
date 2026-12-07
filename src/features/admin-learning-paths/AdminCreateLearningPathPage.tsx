import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  CheckCircle2,
  Dumbbell,
  Edit3,
  Flame,
  GraduationCap,
  Headphones,
  MessageSquare,
  Palette,
  Plus,
  Save,
  Sparkles,
  Star,
  Target,
  Trash2,
  Trophy,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import type { LearningPathNode, LearningPathRecord } from './AdminAllLearningPathsPage';

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
}

interface CategoryPageOption {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{ id: string; title: string }>;
}

interface ExamLevelOption {
  id: string;
  subCategoryId: string;
  levelNumber: number;
  levelTitle: string;
  xpReward: number;
}

const COLOR_PRESETS = ['#000000', '#58CC02', '#0B5FFF', '#EA596F', '#F59E0B', '#FF7A00'] as const;

const OFFSET_PRESETS = [
  { label: 'Center', value: 0 },
  { label: 'Left', value: -44 },
  { label: 'Far Left', value: -72 },
  { label: 'Right', value: 44 },
  { label: 'Far Right', value: 72 },
] as const;

const NODE_TYPE_OPTIONS: Array<{ value: LearningPathNode['nodeType']; label: string }> = [
  { value: 'lesson', label: 'Lesson' },
  { value: 'theory', label: 'Theory' },
  { value: 'listening', label: 'Listening' },
  { value: 'kanji', label: 'Kanji' },
  { value: 'practice', label: 'Practice' },
  { value: 'checkpoint', label: 'Checkpoint' },
];

const NODE_ICON_OPTIONS = [
  { key: 'star', label: 'Star', Icon: Star },
  { key: 'book', label: 'Book', Icon: BookOpen },
  { key: 'headphones', label: 'Audio', Icon: Headphones },
  { key: 'dumbbell', label: 'Practice', Icon: Dumbbell },
  { key: 'trophy', label: 'Trophy', Icon: Trophy },
  { key: 'flame', label: 'Flame', Icon: Flame },
  { key: 'zap', label: 'Zap', Icon: Zap },
  { key: 'award', label: 'Award', Icon: Award },
  { key: 'target', label: 'Target', Icon: Target },
  { key: 'sparkles', label: 'Sparkles', Icon: Sparkles },
  { key: 'graduation', label: 'Grad', Icon: GraduationCap },
  { key: 'message', label: 'Chat', Icon: MessageSquare },
] as const;

const EMPTY_NODE: Omit<LearningPathNode, 'id'> = {
  levelNumber: 1,
  title: '',
  nodeType: 'lesson',
  nodeIcon: 'star',
  xp: 15,
  nodeColor: '#58CC02',
  offsetPx: 0,
};

function getNodeIcon(type: LearningPathNode['nodeType'], iconKey?: string) {
  const matched = NODE_ICON_OPTIONS.find((item) => item.key === iconKey);
  if (matched) return matched.Icon;
  if (type === 'theory') return BookOpen;
  if (type === 'listening') return Headphones;
  if (type === 'practice') return Dumbbell;
  if (type === 'checkpoint') return Trophy;
  return Star;
}

export function AdminCreateLearningPathPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const editId = searchParams.get('id') ?? '';
  const templateId = searchParams.get('templateId') ?? '';

  const { data: categories = [] } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`);
      if (!res.ok) throw new Error('Failed to load categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [] } = useQuery<CategoryPageOption[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`);
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageOption[];
    },
  });

  const { data: examLevels = [] } = useQuery<ExamLevelOption[]>({
    queryKey: ['admin-exam-levels'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/exam-levels`);
      if (!res.ok) throw new Error('Failed to load exam levels');
      return (await res.json()) as ExamLevelOption[];
    },
  });

  const { data: existingPaths = [], isFetched: pathsFetched } = useQuery<LearningPathRecord[]>({
    queryKey: ['admin-learning-paths'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`);
      if (!res.ok) throw new Error('Failed to load learning paths');
      return (await res.json()) as LearningPathRecord[];
    },
  });

  const subCategoryOptions = useMemo(() => {
    const items: Array<{ id: string; title: string; categoryId: string; categoryTitle: string }> =
      [];
    for (const page of categoryPages) {
      const matchedCat = categories.find(
        (c) => c.id === page.categoryId || c.ctaLink === page.targetRoute,
      );
      for (const sub of page.subCategories ?? []) {
        items.push({
          id: sub.id,
          title: sub.title,
          categoryId: matchedCat?.id ?? page.categoryId ?? '',
          categoryTitle: matchedCat?.title ?? page.heading ?? page.targetRoute,
        });
      }
    }
    return items;
  }, [categories, categoryPages]);

  const [pathId, setPathId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [themeColor, setThemeColor] = useState('#000000');
  const [accentColor, setAccentColor] = useState('#58CC02');
  const [status, setStatus] = useState('PUBLISHED');
  const [isTemplate, setIsTemplate] = useState(false);
  const [nodes, setNodes] = useState<LearningPathNode[]>([]);

  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [draftNode, setDraftNode] = useState<Omit<LearningPathNode, 'id'>>(EMPTY_NODE);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!pathsFetched) return;
    if (editId) {
      const found = existingPaths.find((p) => p.id === editId);
      if (found) {
        setPathId(found.id);
        setTitle(found.title);
        setDescription(found.description ?? '');
        setCategoryId(found.categoryId ?? '');
        setSubCategoryId(found.subCategoryId ?? '');
        setThemeColor(found.themeColor || '#000000');
        setAccentColor(found.accentColor || '#58CC02');
        setStatus(found.status ?? 'PUBLISHED');
        setIsTemplate(Boolean(found.isTemplate));
        setNodes(found.nodes ?? []);
      }
    } else if (templateId) {
      const tpl = existingPaths.find((p) => p.id === templateId);
      if (tpl) {
        setPathId('');
        setTitle(tpl.title.replace(/\s*\(Template\)$/i, ''));
        setDescription(tpl.description ?? '');
        setThemeColor(tpl.themeColor || '#000000');
        setAccentColor(tpl.accentColor || '#58CC02');
        setIsTemplate(false);
        setNodes(
          (tpl.nodes ?? []).map((n, idx) => ({
            ...n,
            id: `node-${Date.now()}-${idx}`,
          })),
        );
      }
    }
  }, [editId, existingPaths, pathsFetched, templateId]);

  const selectedSub = subCategoryOptions.find((s) => s.id === subCategoryId) ?? null;
  const selectedCat = categories.find((c) => c.id === categoryId) ?? null;

  const levelsForSub = useMemo(
    () =>
      examLevels
        .filter((l) => l.subCategoryId === subCategoryId)
        .sort((a, b) => a.levelNumber - b.levelNumber),
    [examLevels, subCategoryId],
  );

  const handleSelectSubCategory = (nextSubId: string) => {
    setSubCategoryId(nextSubId);
    const sub = subCategoryOptions.find((s) => s.id === nextSubId);
    if (sub) {
      if (sub.categoryId) setCategoryId(sub.categoryId);
      if (!title.trim()) setTitle(`${sub.title} Learning Path`);
    }
  };

  const handleAutoImportLevels = () => {
    if (levelsForSub.length === 0) return;
    const snakeOffsets = [0, -44, -64, -32, 24, 56, 28, 0];
    const imported: LearningPathNode[] = levelsForSub.map((lvl, idx) => ({
      id: `node-${Date.now()}-${idx}`,
      levelNumber: lvl.levelNumber,
      title: lvl.levelTitle,
      nodeType: idx === levelsForSub.length - 1 ? 'checkpoint' : 'lesson',
      xp: lvl.xpReward ?? 15,
      nodeColor: accentColor,
      offsetPx: snakeOffsets[idx % snakeOffsets.length] ?? 0,
    }));
    setNodes(imported);
  };

  const saveNode = () => {
    if (!draftNode.title.trim()) return;
    const next = editingNodeId
      ? nodes.map((n) => (n.id === editingNodeId ? { ...draftNode, id: editingNodeId } : n))
      : [...nodes, { ...draftNode, id: `node-${Date.now()}` }];
    setNodes(next);
    setEditingNodeId(null);
    setDraftNode({ ...EMPTY_NODE, nodeColor: accentColor, levelNumber: next.length + 1 });
  };

  const startEditNode = (node: LearningPathNode) => {
    setEditingNodeId(node.id);
    setDraftNode({
      levelNumber: node.levelNumber,
      title: node.title,
      nodeType: node.nodeType,
      nodeIcon: node.nodeIcon ?? 'star',
      xp: node.xp,
      nodeColor: node.nodeColor,
      offsetPx: node.offsetPx,
    });
  };

  const moveNode = (idx: number, delta: -1 | 1) => {
    const next = [...nodes];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(idx, 1);
    if (item) next.splice(target, 0, item);
    setNodes(next);
  };

  const saveMutation = useMutation({
    mutationFn: async (asTemplate: boolean) => {
      if (!title.trim()) throw new Error('Please enter a Learning Path title.');
      setSaveError(null);
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: pathId || undefined,
          title: title.trim(),
          description,
          categoryId: categoryId || selectedSub?.categoryId || '',
          categoryTitle: selectedCat?.title || selectedSub?.categoryTitle || '',
          subCategoryId: asTemplate ? '' : subCategoryId,
          subCategoryTitle: asTemplate ? '' : (selectedSub?.title ?? ''),
          themeColor,
          accentColor,
          nodes,
          isTemplate: asTemplate || isTemplate,
          status,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Failed to save learning path (HTTP ${res.status})`);
      }
      return (await res.json()) as LearningPathRecord;
    },
    onSuccess: async (saved) => {
      setPathId(saved.id);
      setSavedNotice(
        saved.isTemplate
          ? 'Saved as a reusable Path Template!'
          : 'Learning Path saved and ready for students!',
      );
      await queryClient.invalidateQueries({ queryKey: ['admin-learning-paths'] });
      await queryClient.invalidateQueries({ queryKey: ['catalog-learning-paths'] });
    },
    onError: (err: Error) => setSaveError(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {editId ? 'Edit Learning Path' : 'Create Learning Path'}
          </h1>
          <p className="text-sm text-slate-500">
            Design a unique, color-coded Duolingo-style learning path for a Course Category and
            Sub-Category.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => saveMutation.mutate(true)}
            disabled={saveMutation.isPending}
            className="rounded-xl text-xs font-bold"
          >
            Save as Template
          </Button>
          <Button
            type="button"
            onClick={() => saveMutation.mutate(false)}
            disabled={saveMutation.isPending}
            className="rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Learning Path'}
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center justify-between rounded-2xl  -emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-[#2E7D1B]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => void navigate('/admin/all-learning-paths')}
            className="underline"
          >
            View All Paths &rarr;
          </button>
        </div>
      )}

      {saveError && (
        <div className="rounded-2xl  -rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {saveError}
        </div>
      )}

      {/* Step 1: Course Binding & Colors */}
      <div className="rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
            1. Bind Course Category, Sub-Category &amp; Path Colors
          </h2>
          {levelsForSub.length > 0 && (
            <button
              type="button"
              onClick={handleAutoImportLevels}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-xs font-bold text-[#000000] hover:bg-[#E4D5FF]"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Auto-Import {levelsForSub.length} Exam Level(s)
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="text-xs font-bold text-slate-700">Sub-Category Course</label>
            <select
              value={subCategoryId}
              onChange={(e) => handleSelectSubCategory(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              <option value="">-- Select Sub-Category --</option>
              {subCategoryOptions.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.title} ({sub.categoryTitle})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Learning Path Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Japanese Language N5 Gamified Path"
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="text-xs font-bold text-slate-700">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short motivation or overview for this path..."
              className="mt-1 h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Primary Banner Color</label>
            <div className="mt-2 flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#000000]" />
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setThemeColor(hex)}
                  className={`h-6 w-6 rounded-full -2 ${
                    themeColor === hex ? '-slate-900 scale-110' : '-white'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="h-7 w-8 cursor-pointer rounded  -slate-200"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Default Node Color</label>
            <div className="mt-2 flex items-center gap-2">
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setAccentColor(hex);
                    setDraftNode((prev) => ({ ...prev, nodeColor: hex }));
                  }}
                  className={`h-6 w-6 rounded-full -2 ${
                    accentColor === hex ? '-slate-900 scale-110' : '-white'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={accentColor}
                onChange={(e) => {
                  setAccentColor(e.target.value);
                  setDraftNode((prev) => ({ ...prev, nodeColor: e.target.value }));
                }}
                className="h-7 w-8 cursor-pointer rounded  -slate-200"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Node Designer & Live Path Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl  -slate-200 bg-white p-5 shadow-md shadow-black/5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              {editingNodeId ? '2. Edit Path Node' : '2. Add Path Node'}
            </h2>
            {editingNodeId && (
              <button
                type="button"
                onClick={() => {
                  setEditingNodeId(null);
                  setDraftNode(EMPTY_NODE);
                }}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">Node Title</label>
              <input
                value={draftNode.title}
                onChange={(e) => setDraftNode({ ...draftNode, title: e.target.value })}
                placeholder="e.g. Particles は & が"
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Linked Exam Level</label>
              <input
                type="number"
                min={1}
                value={draftNode.levelNumber}
                onChange={(e) =>
                  setDraftNode({
                    ...draftNode,
                    levelNumber: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-slate-700">Node Type</label>
              <select
                value={draftNode.nodeType}
                onChange={(e) =>
                  setDraftNode({
                    ...draftNode,
                    nodeType: e.target.value as LearningPathNode['nodeType'],
                  })
                }
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-2 text-xs font-semibold"
              >
                {NODE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">XP Reward</label>
              <input
                type="number"
                min={5}
                value={draftNode.xp}
                onChange={(e) =>
                  setDraftNode({ ...draftNode, xp: Math.max(5, Number(e.target.value) || 15) })
                }
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-3 text-xs font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700">Curve Position</label>
              <select
                value={draftNode.offsetPx}
                onChange={(e) => setDraftNode({ ...draftNode, offsetPx: Number(e.target.value) })}
                className="mt-1 h-9 w-full rounded-xl  -slate-200 px-2 text-xs font-semibold"
              >
                {OFFSET_PRESETS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Node Icon</label>
            <div className="mt-1.5 grid grid-cols-6 gap-2">
              {NODE_ICON_OPTIONS.map(({ key, label, Icon: PickerIcon }) => {
                const selected = (draftNode.nodeIcon ?? 'star') === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDraftNode({ ...draftNode, nodeIcon: key })}
                    title={label}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl  py-2 text-[10px] font-bold transition ${
                      selected
                        ? ' bg-[#ADFF2F] text-[#000000]'
                        : '-slate-200 bg-white text-slate-600 hover:-slate-300'
                    }`}
                  >
                    <PickerIcon className="h-4 w-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Node Color</label>
            <div className="mt-1.5 flex items-center gap-2">
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setDraftNode({ ...draftNode, nodeColor: hex })}
                  className={`h-6 w-6 rounded-full -2 ${
                    draftNode.nodeColor === hex ? '-slate-900 scale-110' : '-white'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={draftNode.nodeColor}
                onChange={(e) => setDraftNode({ ...draftNode, nodeColor: e.target.value })}
                className="h-7 w-8 cursor-pointer rounded  -slate-200"
              />
            </div>
          </div>

          <Button
            type="button"
            onClick={saveNode}
            className="h-9 w-full rounded-xl bg-[#0B5FFF] text-xs font-bold text-white hover:bg-[#094AD0]"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {editingNodeId ? 'Update Path Node' : 'Add Node to Path'}
          </Button>
        </div>

        {/* Live Colored Gamified Path Preview */}
        <div className="rounded-3xl  -black/10 bg-gradient-to-b from-[#F6FDE8] to-white p-6 lg:col-span-7 space-y-6">
          <div
            className="flex items-center justify-between rounded-2xl p-5 text-white shadow-md shadow-black/5"
            style={{ backgroundColor: themeColor }}
          >
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/85">
                <Sparkles className="h-3.5 w-3.5" />
                {selectedSub?.title || 'Course Learning Path'}
              </p>
              <h3 className="mt-1 text-xl font-extrabold">{title || 'Learning Path Preview'}</h3>
            </div>
            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold">
              {nodes.length} Nodes
            </span>
          </div>

          {nodes.length === 0 ? (
            <div className="rounded-2xl  -dashed -slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Add nodes on the left (or click Auto-Import Exam Levels) to preview your snake path.
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-5 py-2">
              {nodes.map((node, idx) => {
                const Icon = getNodeIcon(node.nodeType, node.nodeIcon);
                return (
                  <div
                    key={node.id}
                    className="flex flex-col items-center gap-1.5"
                    style={{ transform: `translateX(${node.offsetPx}px)` }}
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-full -4 -white text-white shadow-md"
                        style={{ backgroundColor: node.nodeColor || accentColor }}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => startEditNode(node)}
                          className="rounded p-1 text-[#000000] hover:bg-[#F6FDE8]"
                          aria-label="Edit node"
                        >
                          <Edit3 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveNode(idx, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100"
                          aria-label="Move up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveNode(idx, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100"
                          aria-label="Move down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setNodes(nodes.filter((n) => n.id !== node.id))}
                          className="rounded p-1 text-[#EA596F] hover:bg-rose-50"
                          aria-label="Delete node"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold text-[#11183C]">
                      L{node.levelNumber}: {node.title}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      {node.nodeType.toUpperCase()} · +{node.xp} XP
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
