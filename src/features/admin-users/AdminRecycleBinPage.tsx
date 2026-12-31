import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, RotateCcw, Search, Trash2 } from 'lucide-react';
import { env } from '@/config/env';

interface RecycleBinItem {
  id: string;
  kind: string;
  title: string;
  collectionName: string;
  deletedAt: string;
  deletedDateKey: string;
}

export function AdminRecycleBinPage() {
  const [items, setItems] = useState<RecycleBinItem[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    void fetch(`${env.VITE_API_BASE_URL}/admin/recycle-bin`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setItems(d))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const dateCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const key = item.deletedDateKey || item.deletedAt?.slice(0, 10) || '';
      if (key) map.set(key, (map.get(key) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const dateKey = item.deletedDateKey || item.deletedAt?.slice(0, 10) || '';
      if (selectedDate && dateKey !== selectedDate) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q) ||
        item.collectionName.toLowerCase().includes(q)
      );
    });
  }, [items, selectedDate, search]);

  const handleRestore = async (id: string) => {
    setBusyId(id);
    try {
      await fetch(`${env.VITE_API_BASE_URL}/admin/recycle-bin/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
      });
      load();
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    setBusyId(id);
    try {
      await fetch(`${env.VITE_API_BASE_URL}/admin/recycle-bin/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
          <Trash2 className="h-3.5 w-3.5" />
          Administration · Recycle Bin
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">Recycle Bin</h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          Deleted items are stored here with full calendar history. Restore items back to their
          original section or delete them permanently from the database.
        </p>
      </div>

      {/* Calendar Date Filter & Search */}
      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-emerald-600" />
            <span className="text-xs font-extrabold text-slate-800">Delete History Calendar</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-8 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
            />
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-200"
              >
                All Dates
              </button>
            )}
          </div>

          <div className="relative w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search deleted items..."
              className="h-8 w-full rounded-full border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs font-semibold outline-none"
            />
          </div>
        </div>

        {dateCounts.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {dateCounts.map(([dateKey, count]) => (
              <button
                key={dateKey}
                type="button"
                onClick={() => setSelectedDate(selectedDate === dateKey ? '' : dateKey)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  selectedDate === dateKey
                    ? 'bg-black text-[#ADFF2F]'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {dateKey} ({count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Deleted Items List */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="mb-3 text-sm font-black text-slate-900">
          Deleted Items ({filtered.length})
        </h2>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs font-semibold text-slate-400">
            Recycle bin is empty.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <p className="font-extrabold text-slate-900">{item.title}</p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    {item.kind} · Deleted: {new Date(item.deletedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleRestore(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handlePermanentDelete(item.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 text-[11px] font-extrabold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Permanently
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
