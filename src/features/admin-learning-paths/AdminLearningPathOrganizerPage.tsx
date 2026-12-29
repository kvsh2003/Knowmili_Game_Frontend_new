import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  GripVertical,
  Link2,
  Lock,
  Palette,
  Plus,
  Route,
  Save,
  Unlink,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import {
  COLOR_PRESETS,
  LearningPathNodeIcon,
  broadcastLearningPathUpdate,
  resolveNodeContentType,
  type LearningPathOrganizerRecord,
  type LearningPathRecord,
} from '@/features/learning-guide/learningPathShared';

interface CourseCategoryOption {
  id: string;
  title: string;
  ctaLink?: string;
  accentColor?: string;
  countryCode?: string;
}

interface CategoryPageOption {
  id: string;
  categoryId?: string;
  targetRoute: string;
  heading: string;
  subCategories: Array<{
    id: string;
    title: string;
    accentColor?: string;
  }>;
}

interface SubCategoryStageInfo {
  subCategoryId: string;
  subCategoryTitle: string;
  path: LearningPathRecord | null;
  nodesCount: number;
  totalXp: number;
  themeColor: string;
  accentColor: string;
}

function normalizeRoute(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, '').toLowerCase() : withSlash;
}

export function AdminLearningPathOrganizerPage() {
  const queryClient = useQueryClient();

  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [organizerId, setOrganizerId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [themeColor, setThemeColor] = useState('#000000');
  const [connectedSubIds, setConnectedSubIds] = useState<string[]>([]);
  const [enforceSequentialLock, setEnforceSequentialLock] = useState(true);
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');

  const [draggedSubId, setDraggedSubId] = useState<string | null>(null);
  const [dragOverSubId, setDragOverSubId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: categories = [], isFetched: categoriesFetched } = useQuery<CourseCategoryOption[]>({
    queryKey: ['admin-course-categories'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load course categories');
      return (await res.json()) as CourseCategoryOption[];
    },
  });

  const { data: categoryPages = [], isFetched: pagesFetched } = useQuery<CategoryPageOption[]>({
    queryKey: ['admin-category-pages'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/category-pages`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load category pages');
      return (await res.json()) as CategoryPageOption[];
    },
  });

  const { data: learningPaths = [], isFetched: pathsFetched } = useQuery<LearningPathRecord[]>({
    queryKey: ['admin-learning-paths'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-paths`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load learning paths');
      return (await res.json()) as LearningPathRecord[];
    },
  });

  const { data: organizers = [], isFetched: organizersFetched } = useQuery<
    LearningPathOrganizerRecord[]
  >({
    queryKey: ['admin-learning-path-organizers'],
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-path-organizers`, {
        cache: 'no-store',
      });
      if (!res.ok) return [];
      return (await res.json()) as LearningPathOrganizerRecord[];
    },
  });

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  // Discover all Sub-Categories & their Learning Paths belonging to a given Course Category
  const getSubCategoriesForCategory = useMemo(() => {
    return (catId: string): SubCategoryStageInfo[] => {
      const cat = categories.find((c) => c.id === catId);
      if (!cat) return [];
      const catRoute = normalizeRoute(cat.ctaLink);
      const map = new Map<string, SubCategoryStageInfo>();

      // 1. Sub-categories configured on the matching Category Page(s)
      for (const page of categoryPages) {
        const matchesPage =
          page.categoryId === cat.id ||
          (catRoute && normalizeRoute(page.targetRoute) === catRoute);
        if (!matchesPage) continue;

        for (const sub of page.subCategories ?? []) {
          if (!sub.id || map.has(sub.id)) continue;
          const matchedPath =
            learningPaths.find((p) => !p.isTemplate && p.subCategoryId === sub.id) ?? null;
          const nodes = matchedPath?.nodes ?? [];
          map.set(sub.id, {
            subCategoryId: sub.id,
            subCategoryTitle: sub.title || matchedPath?.subCategoryTitle || 'Sub-Category',
            path: matchedPath,
            nodesCount: nodes.length,
            totalXp: nodes.reduce((sum, n) => sum + (n.xp ?? 15), 0),
            themeColor: matchedPath?.themeColor || sub.accentColor || cat.accentColor || '#000000',
            accentColor: matchedPath?.accentColor || sub.accentColor || '#58CC02',
          });
        }
      }

      // 2. Any Learning Paths directly tagged with this categoryId or categoryTitle
      for (const path of learningPaths) {
        if (path.isTemplate || !path.subCategoryId || map.has(path.subCategoryId)) continue;
        const matchesCat =
          path.categoryId === cat.id ||
          (Boolean(path.categoryTitle) &&
            path.categoryTitle?.trim().toLowerCase() === cat.title.trim().toLowerCase());
        if (!matchesCat) continue;
        const nodes = path.nodes ?? [];
        map.set(path.subCategoryId, {
          subCategoryId: path.subCategoryId,
          subCategoryTitle: path.subCategoryTitle || path.title,
          path,
          nodesCount: nodes.length,
          totalXp: nodes.reduce((sum, n) => sum + (n.xp ?? 15), 0),
          themeColor: path.themeColor || cat.accentColor || '#000000',
          accentColor: path.accentColor || '#58CC02',
        });
      }

      return Array.from(map.values());
    };
  }, [categories, categoryPages, learningPaths]);

  const hydrateForCategory = (catId: string) => {
    setSelectedCategoryId(catId);
    setFeedback(null);
    const cat = categories.find((c) => c.id === catId);
    const subs = getSubCategoriesForCategory(catId);
    const existingOrg = organizers.find((o) => o.categoryId === catId);

    if (existingOrg) {
      const validIds = existingOrg.connectedSubCategoryIds.filter((id) =>
        subs.some((s) => s.subCategoryId === id),
      );
      setOrganizerId(existingOrg.id);
      setTitle(existingOrg.title || `${cat?.title ?? 'Course'} — Connected Learning Path`);
      setDescription(existingOrg.description ?? '');
      setThemeColor(existingOrg.themeColor || cat?.accentColor || '#000000');
      setConnectedSubIds(validIds);
      setEnforceSequentialLock(existingOrg.enforceSequentialLock !== false);
      setStatus(existingOrg.status === 'DRAFT' ? 'DRAFT' : 'PUBLISHED');
    } else {
      setOrganizerId('');
      setTitle(cat ? `${cat.title} — Connected Learning Path` : '');
      setDescription(
        cat
          ? `Complete step-by-step learning path connecting all ${cat.title} sub-categories in sequence.`
          : '',
      );
      setThemeColor(cat?.accentColor || '#000000');
      setConnectedSubIds(subs.map((s) => s.subCategoryId));
      setEnforceSequentialLock(true);
      setStatus('PUBLISHED');
    }
  };

  // Auto-select initial category once data loads
  useEffect(() => {
    if (!categoriesFetched || !pagesFetched || !pathsFetched || !organizersFetched) return;
    if (selectedCategoryId && categories.some((c) => c.id === selectedCategoryId)) return;
    const catWithOrg = categories.find((c) => organizers.some((o) => o.categoryId === c.id));
    const catWithSubs = categories.find((c) => getSubCategoriesForCategory(c.id).length > 0);
    const initialCat = catWithOrg ?? catWithSubs ?? categories[0];
    if (initialCat) {
      hydrateForCategory(initialCat.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    categories,
    categoriesFetched,
    organizers,
    organizersFetched,
    pagesFetched,
    pathsFetched,
    selectedCategoryId,
  ]);

  const allCategorySubs = useMemo(
    () => (selectedCategoryId ? getSubCategoriesForCategory(selectedCategoryId) : []),
    [getSubCategoriesForCategory, selectedCategoryId],
  );

  const subInfoById = useMemo(() => {
    const map = new Map<string, SubCategoryStageInfo>();
    for (const s of allCategorySubs) {
      map.set(s.subCategoryId, s);
    }
    return map;
  }, [allCategorySubs]);

  const connectedStages = useMemo(
    () =>
      connectedSubIds
        .map((id) => subInfoById.get(id))
        .filter((item): item is SubCategoryStageInfo => Boolean(item)),
    [connectedSubIds, subInfoById],
  );

  const unconnectedStages = useMemo(() => {
    const connectedSet = new Set(connectedSubIds);
    return allCategorySubs.filter((s) => !connectedSet.has(s.subCategoryId));
  }, [allCategorySubs, connectedSubIds]);

  const totalConnectedNodes = useMemo(
    () => connectedStages.reduce((sum, s) => sum + s.nodesCount, 0),
    [connectedStages],
  );

  const totalConnectedXp = useMemo(
    () => connectedStages.reduce((sum, s) => sum + s.totalXp, 0),
    [connectedStages],
  );

  const moveConnectedStage = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= connectedSubIds.length ||
      toIndex >= connectedSubIds.length
    ) {
      return;
    }
    const next = [...connectedSubIds];
    const [moved] = next.splice(fromIndex, 1);
    if (!moved) return;
    next.splice(toIndex, 0, moved);
    setConnectedSubIds(next);
  };

  const connectSubCategory = (subId: string) => {
    if (connectedSubIds.includes(subId)) return;
    setConnectedSubIds((prev) => [...prev, subId]);
  };

  const disconnectSubCategory = (subId: string) => {
    setConnectedSubIds((prev) => prev.filter((id) => id !== subId));
  };

  const connectAllSubCategories = () => {
    const existingSet = new Set(connectedSubIds);
    const missing = allCategorySubs
      .map((s) => s.subCategoryId)
      .filter((id) => !existingSet.has(id));
    setConnectedSubIds([...connectedSubIds, ...missing]);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCategoryId) {
        throw new Error('Please select a Course Category first.');
      }
      if (connectedSubIds.length === 0) {
        throw new Error('Please connect at least one Sub-Category Learning Path in the chain.');
      }
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/learning-path-organizers`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: organizerId || undefined,
          categoryId: selectedCategoryId,
          categoryTitle: selectedCategory?.title ?? '',
          title:
            title.trim() ||
            `${selectedCategory?.title ?? 'Course'} — Connected Learning Path`,
          description: description.trim(),
          themeColor,
          connectedSubCategoryIds: connectedSubIds,
          enforceSequentialLock,
          status,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'Failed to save Learning Path connecting order');
      }
      return (await res.json()) as LearningPathOrganizerRecord;
    },
    onSuccess: async (saved) => {
      setOrganizerId(saved.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-learning-path-organizers'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-learning-path-organizers'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-learning-paths'] }),
      ]);
      broadcastLearningPathUpdate();
      setFeedback({
        type: 'success',
        text: `Saved connected learning path order (${saved.connectedSubCategoryIds.length} Sub-Categories) for "${saved.categoryTitle}" and synced to User Learning Guide!`,
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-[#000000] uppercase">
            <Link2 className="h-3.5 w-3.5" />
            Academic Management • Learning Path Builder
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Learning Path Organizer</h1>
          <p className="text-xs text-slate-500">
            Arrange how Sub-Category Learning Paths inside a Course Category connect to one another
            so one Sub-Category&apos;s end flows directly into the next Sub-Category&apos;s start.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">
            Connected Stages: {connectedStages.length}
          </span>
          <span className="rounded-xl bg-[#F6FDE8] px-3 py-2 text-xs font-extrabold text-black">
            Total Nodes: {totalConnectedNodes} (+{totalConnectedXp} XP)
          </span>
          <Button
            type="button"
            disabled={saveMutation.isPending || !selectedCategoryId}
            onClick={() => saveMutation.mutate()}
            className="h-10 rounded-xl bg-[#000000] px-5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
          >
            <Save className="mr-1.5 h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Connected Path Order'}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-[#2E7D1B]'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Step 1: Select Course Category & Master Connected Path Settings */}
      <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black text-xs font-extrabold text-[#ADFF2F]">
              1
            </span>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
              Select Course Category &amp; Master Path Settings
            </h2>
            {organizerId && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                Live &amp; Synced with Student Learning Guide
              </span>
            )}
          </div>

          {/* Quick Course Category Switcher Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {categories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId;
              const hasOrg = organizers.some((o) => o.categoryId === cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => hydrateForCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                    isSelected
                      ? 'bg-black text-[#ADFF2F] shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-[#F6FDE8]'
                  }`}
                >
                  <span>{cat.title}</span>
                  {hasOrg && (
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isSelected ? 'bg-[#ADFF2F]' : 'bg-[#58CC02]'
                      }`}
                      title="Connected order saved"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="text-xs font-bold text-slate-700">Course Category *</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => hydrateForCategory(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold text-[#11183C]"
            >
              <option value="">-- Select Course Category --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.title} ({getSubCategoriesForCategory(cat.id).length} Sub-Categories)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Connected Master Path Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Japanese Language Complete Connected Path"
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
            >
              <option value="PUBLISHED">PUBLISHED (Active on User Learning Guide)</option>
              <option value="DRAFT">DRAFT</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="text-xs font-bold text-slate-700">Description (Optional)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Overview shown on the connected learning path header..."
              className="mt-1 h-10 w-full rounded-xl bg-slate-50 px-3 text-xs"
            />
          </div>

          <div className="md:col-span-4">
            <label className="text-xs font-bold text-slate-700">Sub-Category Unlocking Rule</label>
            <button
              type="button"
              onClick={() => setEnforceSequentialLock((v) => !v)}
              className={`mt-1 flex h-10 w-full items-center justify-between rounded-xl px-3 text-xs font-extrabold transition ${
                enforceSequentialLock
                  ? 'bg-[#F6FDE8] text-[#11183C] ring-1 ring-[#58CC02]/50'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" />
                {enforceSequentialLock
                  ? 'Sequential (Finish Stage 1 → Unlocks Stage 2)'
                  : 'Open Access (All Connected Stages Unlocked)'}
              </span>
            </button>
          </div>

          <div className="md:col-span-3">
            <label className="text-xs font-bold text-slate-700">Master Header Color</label>
            <div className="mt-2 flex items-center gap-1.5">
              <Palette className="h-4 w-4 text-black" />
              {COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setThemeColor(hex)}
                  className={`h-6 w-6 rounded-full transition ${
                    themeColor === hex ? 'scale-110 ring-2 ring-slate-900' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Connecting Order Builder (Left) + Full Connected Winding Path Preview (Right) */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Sub-Category Connecting Chain Builder */}
        <div className="space-y-4 rounded-2xl bg-white p-5 shadow-md shadow-black/5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-black text-xs font-extrabold text-[#ADFF2F]">
                2
              </span>
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-black">
                  Sub-Category Connecting Order
                </h2>
                <p className="text-[11px] text-slate-500">
                  Drag cards or use arrows to arrange which Sub-Category connects to the next.
                </p>
              </div>
            </div>

            {unconnectedStages.length > 0 && (
              <button
                type="button"
                onClick={connectAllSubCategories}
                className="rounded-xl bg-[#ADFF2F] px-3 py-1.5 text-[11px] font-extrabold text-black hover:brightness-95"
              >
                + Connect All ({unconnectedStages.length})
              </button>
            )}
          </div>

          {allCategorySubs.length === 0 ? (
            <div className="space-y-2 rounded-2xl bg-slate-50 p-6 text-center">
              <Route className="mx-auto h-7 w-7 text-slate-400" />
              <p className="text-xs font-extrabold text-[#11183C]">
                No Sub-Categories found in &ldquo;{selectedCategory?.title || 'this Category'}&rdquo;
              </p>
              <p className="text-[11px] text-slate-500">
                Add Sub-Categories in{' '}
                <Link to="/admin/course-levels" className="font-bold text-[#0B5FFF] underline">
                  Course Levels / Sub-Categories
                </Link>{' '}
                and build their paths in{' '}
                <Link
                  to="/admin/create-learning-path"
                  className="font-bold text-[#0B5FFF] underline"
                >
                  Create Learning Path
                </Link>
                .
              </p>
            </div>
          ) : connectedStages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
              No Sub-Categories connected yet. Click <strong>+ Connect</strong> below to build the
              sequence.
            </div>
          ) : (
            <div className="space-y-1">
              {connectedStages.map((stage, idx) => {
                const isDragging = draggedSubId === stage.subCategoryId;
                const isDragOver =
                  dragOverSubId === stage.subCategoryId && draggedSubId !== stage.subCategoryId;
                const nextStage = connectedStages[idx + 1] ?? null;

                return (
                  <div key={stage.subCategoryId}>
                    <div
                      draggable
                      onDragStart={(e) => {
                        setDraggedSubId(stage.subCategoryId);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', stage.subCategoryId);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverSubId !== stage.subCategoryId) {
                          setDragOverSubId(stage.subCategoryId);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverSubId === stage.subCategoryId) {
                          setDragOverSubId(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceId = draggedSubId || e.dataTransfer.getData('text/plain');
                        setDraggedSubId(null);
                        setDragOverSubId(null);
                        if (!sourceId || sourceId === stage.subCategoryId) return;
                        const fromIdx = connectedSubIds.indexOf(sourceId);
                        if (fromIdx >= 0) {
                          moveConnectedStage(fromIdx, idx);
                        }
                      }}
                      onDragEnd={() => {
                        setDraggedSubId(null);
                        setDragOverSubId(null);
                      }}
                      className={`rounded-2xl border p-3.5 transition ${
                        isDragOver
                          ? 'border-[#0B5FFF] bg-[#F6FDE8] ring-2 ring-[#0B5FFF]'
                          : isDragging
                            ? 'border-slate-300 bg-slate-100 opacity-60'
                            : 'border-slate-200/85 bg-slate-50/75 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span
                            title="Drag to reorder stage"
                            className="inline-flex cursor-grab items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-black text-white shadow-2xs active:cursor-grabbing"
                            style={{ backgroundColor: stage.themeColor }}
                          >
                            <GripVertical className="h-3.5 w-3.5" />
                            <span>{idx + 1}</span>
                          </span>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[#11183C]">
                              {stage.subCategoryTitle}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {stage.nodesCount > 0 ? (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                                  {stage.nodesCount} Path Node{stage.nodesCount === 1 ? '' : 's'} ·
                                  +{stage.totalXp} XP
                                </span>
                              ) : (
                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                                  0 Nodes — Add nodes in Create Path
                                </span>
                              )}

                              <Link
                                to={`/admin/create-learning-path?subCategoryId=${encodeURIComponent(stage.subCategoryId)}`}
                                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#0B5FFF] hover:underline"
                              >
                                <Edit3 className="h-3 w-3" />
                                <span>{stage.nodesCount > 0 ? 'Edit Nodes' : 'Add Nodes'}</span>
                              </Link>
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <select
                            value={idx}
                            disabled={connectedStages.length <= 1}
                            onChange={(e) => moveConnectedStage(idx, Number(e.target.value))}
                            aria-label={`Stage position for ${stage.subCategoryTitle}`}
                            className="h-7 rounded-lg bg-white px-1.5 text-[11px] font-extrabold text-[#11183C] ring-1 ring-slate-200 disabled:opacity-45"
                          >
                            {connectedStages.map((_, posIdx) => (
                              <option key={posIdx} value={posIdx}>
                                Stage #{posIdx + 1}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveConnectedStage(idx, idx - 1)}
                            title="Move earlier"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-[#ADFF2F] disabled:opacity-35"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={idx === connectedStages.length - 1}
                            onClick={() => moveConnectedStage(idx, idx + 1)}
                            title="Move later"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-[#ADFF2F] disabled:opacity-35"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => disconnectSubCategory(stage.subCategoryId)}
                            title="Disconnect from chain"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-rose-500 ring-1 ring-slate-200 hover:bg-rose-50"
                          >
                            <Unlink className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Visual Connector Arrow Between Stages */}
                    {nextStage && (
                      <div className="flex flex-col items-center py-1">
                        <div className="h-3 w-0.5 bg-[#58CC02]" />
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#58CC02]/40 bg-[#F6FDE8] px-3 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                          <Link2 className="h-3 w-3" />
                          End of Stage {idx + 1} &rarr; Starts Stage {idx + 2} (
                          {nextStage.subCategoryTitle})
                        </span>
                        <div className="h-3 w-0.5 bg-[#58CC02]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Unconnected Sub-Categories Pool */}
          {unconnectedStages.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                Unconnected Sub-Categories ({unconnectedStages.length})
              </p>
              <div className="space-y-2">
                {unconnectedStages.map((stage) => (
                  <div
                    key={stage.subCategoryId}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#11183C]">
                        {stage.subCategoryTitle}
                      </p>
                      <p className="text-[10px] font-bold text-slate-500">
                        {stage.nodesCount} Node{stage.nodesCount === 1 ? '' : 's'}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => connectSubCategory(stage.subCategoryId)}
                      className="h-8 rounded-xl bg-black px-3 text-xs font-extrabold text-[#ADFF2F]"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Connect
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Live Full Connected Multi-Sub-Category Learning Path Preview */}
        <div className="space-y-6 rounded-3xl bg-gradient-to-b from-[#F6FDE8] to-white p-6 shadow-md shadow-black/5 lg:col-span-7">
          {/* Master Connected Category Header */}
          <div
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-white shadow-md"
            style={{ backgroundColor: themeColor || '#000000' }}
          >
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#ADFF2F]">
                <Sparkles className="h-3.5 w-3.5" />
                {selectedCategory?.title || 'Connected Course Category'} • Full Connected Path
              </p>
              <h3 className="mt-1 text-xl font-extrabold">
                {title || 'Connected Learning Path Preview'}
              </h3>
              {description && <p className="mt-1 text-xs text-white/80">{description}</p>}
            </div>

            <div className="flex flex-col items-end gap-1">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold">
                {connectedStages.length} Connected Stage{connectedStages.length === 1 ? '' : 's'}
              </span>
              <span className="text-[11px] font-bold text-white/80">
                {totalConnectedNodes} Total Nodes · +{totalConnectedXp} XP
              </span>
            </div>
          </div>

          {connectedStages.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center text-xs text-slate-500">
              Connect Sub-Category paths on the left to preview the continuous multi-stage learning
              journey.
            </div>
          ) : (
            <div className="mx-auto max-w-xl py-2">
              {connectedStages.map((stage, stageIdx) => {
                const stageNodes = stage.path?.nodes ?? [];
                const nextStage = connectedStages[stageIdx + 1] ?? null;

                return (
                  <div key={stage.subCategoryId} className="flex flex-col items-center">
                    {/* Stage Sub-Category Milestone Banner */}
                    <div
                      className="w-full rounded-2xl p-4 text-white shadow-sm"
                      style={{ backgroundColor: stage.themeColor || '#11183C' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                            Stage {stageIdx + 1} of {connectedStages.length}
                          </span>
                          <h4 className="mt-1.5 text-base font-extrabold">
                            {stage.subCategoryTitle}
                          </h4>
                          {stage.path?.title && stage.path.title !== stage.subCategoryTitle && (
                            <p className="text-[11px] text-white/80">{stage.path.title}</p>
                          )}
                        </div>
                        <span className="rounded-xl bg-black/25 px-3 py-1 text-xs font-extrabold">
                          {stageNodes.length} Node{stageNodes.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    {/* Stage Winding Path Nodes */}
                    {stageNodes.length === 0 ? (
                      <div className="my-4 w-full rounded-2xl border border-dashed border-slate-300 bg-white/80 p-5 text-center text-xs text-slate-500">
                        No nodes added to <strong>{stage.subCategoryTitle}</strong> yet.{' '}
                        <Link
                          to={`/admin/create-learning-path?subCategoryId=${encodeURIComponent(stage.subCategoryId)}`}
                          className="font-extrabold text-[#0B5FFF] underline"
                        >
                          Add nodes &rarr;
                        </Link>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center py-5">
                        {stageNodes.map((node, nodeIdx) => {
                          const ct = resolveNodeContentType(node);
                          const nodeBg = node.nodeColor || stage.accentColor || '#58CC02';
                          return (
                            <div key={node.id} className="flex flex-col items-center">
                              {nodeIdx > 0 && (
                                <div className="my-1.5 h-6 w-1 rounded-full bg-slate-300" />
                              )}
                              <div
                                className="flex flex-col items-center gap-1"
                                style={{ transform: `translateX(${node.offsetPx ?? 0}px)` }}
                              >
                                <div
                                  className="flex h-15 w-15 items-center justify-center rounded-full text-white shadow-md"
                                  style={{ backgroundColor: nodeBg }}
                                >
                                  <LearningPathNodeIcon
                                    nodeType={node.nodeType}
                                    nodeIcon={node.nodeIcon}
                                    className="h-6 w-6 text-white"
                                  />
                                </div>
                                <span className="text-xs font-extrabold text-[#11183C]">
                                  {ct === 'exam_level'
                                    ? `L${node.levelNumber}: ${node.title}`
                                    : node.title}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400">
                                  {ct.replace('_', ' ').toUpperCase()} · +{node.xp} XP
                                </span>
                                {node.skipNode?.paperId && (
                                  <div className="mt-2 flex flex-col items-center gap-1">
                                    <div
                                      className="flex h-11 w-11 items-center justify-center rounded-full text-white shadow-md"
                                      style={{ backgroundColor: node.skipNode.nodeColor || '#F59E0B' }}
                                    >
                                      <LearningPathNodeIcon
                                        nodeType="checkpoint"
                                        nodeIcon={node.skipNode.nodeIcon || 'target'}
                                        className="h-4 w-4 text-white"
                                      />
                                    </div>
                                    <span className="text-[10px] font-extrabold text-[#11183C]">
                                      Skip: {node.skipNode.title}
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-400">
                                      Pass {node.skipNode.passingScore}%
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Continuous Bridge Connecting End of Current Sub-Category to Start of Next Sub-Category */}
                    {nextStage && (
                      <div className="my-1 flex w-full flex-col items-center">
                        <div className="h-6 w-1 rounded-full bg-gradient-to-b from-[#58CC02] to-[#0B5FFF]" />
                        <div className="flex items-center gap-2 rounded-full border-2 border-[#58CC02]/50 bg-white px-4 py-1.5 text-[11px] font-extrabold text-[#11183C] shadow-xs">
                          <Link2 className="h-3.5 w-3.5 text-[#58CC02]" />
                          <span>
                            {stage.subCategoryTitle} Complete &rarr; Next:{' '}
                            <strong className="text-[#0B5FFF]">
                              {nextStage.subCategoryTitle}
                            </strong>
                          </span>
                        </div>
                        <div className="h-6 w-1 rounded-full bg-gradient-to-b from-[#0B5FFF] to-slate-400" />
                      </div>
                    )}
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
