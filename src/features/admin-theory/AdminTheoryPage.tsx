import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface TheoryItem {
  id: string;
  code: string;
  title: string;
  category: string;
  status: string;
  version: number;
}

export function AdminTheoryPage() {
  const { data: items = [], isLoading } = useQuery<TheoryItem[]>({
    queryKey: ['admin-theory'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/theory`);
      if (!res.ok) throw new Error('Failed to load theory library');
      return (await res.json()) as TheoryItem[];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Theory Library</h1>
          <p className="text-sm text-slate-500">
            Single source of truth shared by both the Game Player and the Student Learning Guide.
          </p>
        </div>
        <Button asChild className="rounded-xl bg-[#000000] text-xs font-bold text-white">
          <Link to="/admin/theory/create">
            <Plus className="mr-1.5 h-4 w-4" />
            Create Theory
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {isLoading ? (
          <p className="text-xs text-slate-500">Loading theory records...</p>
        ) : items.length === 0 ? (
          <div className="col-span-full rounded-2xl  -dashed -slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No theory records yet. Click &ldquo;Create Theory&rdquo; to open the block-based editor.
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-2xl  -slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-bold text-[#000000]">
                  <BookOpen className="h-3 w-3" />
                  {item.category}
                </span>
                <span className="text-[10px] font-bold text-slate-400">v{item.version}</span>
              </div>
              <h2 className="mt-3 text-base font-extrabold text-slate-900">{item.title}</h2>
              <p className="mt-1 text-xs text-slate-500">Code: {item.code}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
