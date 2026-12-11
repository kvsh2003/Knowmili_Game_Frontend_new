import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '@/config/env';

type DiscountMode = 'none' | 'percent' | 'amount';

interface PriceRow {
  id: string;
  kind: string;
  group: string;
  name: string;
  targetId: string;
  subCategoryId: string;
  listPrice: number;
  mode: DiscountMode;
  value: number;
  label: string;
  active: boolean;
  salePrice: number;
}

function saleOf(row: PriceRow) {
  const list = Math.max(0, Number(row.listPrice) || 0);
  if (!row.active || row.mode === 'none' || row.value <= 0) return list;
  if (row.mode === 'percent') return Math.max(0, Math.round(list * (1 - Math.min(100, row.value) / 100) * 100) / 100);
  return Math.max(0, Math.round((list - row.value) * 100) / 100);
}

function money(value: number) {
  return `$${value.toFixed(2)}`;
}

export function AdminPriceDeskPage() {
  const queryClient = useQueryClient();
  const [rows, setRows] = useState<PriceRow[]>([]);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const desk = useQuery({
    queryKey: ['admin-price-desk'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/marketing/prices`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load prices.');
      return (await res.json()) as { rows: PriceRow[] };
    },
  });

  useEffect(() => {
    if (desk.data) setRows(desk.data.rows);
  }, [desk.data]);

  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/marketing/prices`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rows: rows.map((row) => ({
            ...row,
            listPrice: Math.max(0, Number(row.listPrice) || 0),
            value: Math.max(0, Number(row.value) || 0),
          })),
        }),
      });
      if (!res.ok) throw new Error('Could not save prices.');
      return (await res.json()) as { rows: PriceRow[] };
    },
    onSuccess: async (saved) => {
      setRows(saved.rows);
      setNote('Prices and discounts saved. Checkout, pricing, course fees, and the shop use these amounts.');
      await queryClient.invalidateQueries({ queryKey: ['admin-price-desk'] });
      await queryClient.invalidateQueries({ queryKey: ['public-subscription-plans'] });
      await queryClient.invalidateQueries({ queryKey: ['public-course-duration-offers'] });
    },
    onError: (error: Error) => setNote(error.message),
  });

  const update = (id: string, patch: Partial<PriceRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => !q || `${row.group} ${row.name}`.toLowerCase().includes(q));
  }, [query, rows]);

  const groups = ['Subscriptions', 'Courses', 'Shop'].filter((group) => visible.some((row) => row.group === group));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Prices & Discounts</h1>
          <p className="max-w-2xl text-sm text-slate-500">
            Every subscription, course fee, and shop price. Change the list price or add a percent or dollar discount. People pay the sale price.
          </p>
        </div>
        <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className="h-10 rounded-full bg-[#ADFF2F] px-5 text-xs font-extrabold text-black disabled:opacity-50">
          {save.isPending ? 'Saving…' : 'Save prices'}
        </button>
      </div>
      {note && <p className="rounded-2xl bg-[#ADFF2F]/30 px-4 py-3 text-sm font-bold">{note}</p>}
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search a plan, course, or product"
        className="h-10 w-full max-w-md rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold"
      />
      {desk.isLoading && <p className="text-sm text-slate-500">Loading prices…</p>}
      {groups.map((group) => (
        <div key={group} className="overflow-x-auto rounded-[28px] bg-white shadow-md shadow-black/5">
          <h2 className="px-4 pt-4 text-sm font-black">{group}</h2>
          <table className="mt-2 w-full min-w-[860px] text-left text-sm">
            <thead className="text-[11px] font-extrabold tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2">Item</th>
                <th>List price</th>
                <th>Discount</th>
                <th>Off</th>
                <th>Label</th>
                <th>People pay</th>
              </tr>
            </thead>
            <tbody>
              {visible.filter((row) => row.group === group).map((row) => (
                <tr key={row.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-bold">{row.name}</td>
                  <td>
                    <input type="number" min={0} step="0.01" value={row.listPrice} onChange={(event) => update(row.id, { listPrice: Number(event.target.value) })} className="h-9 w-24 rounded-lg border border-slate-200 px-2 text-sm font-bold" />
                  </td>
                  <td>
                    <select value={row.mode} onChange={(event) => update(row.id, { mode: event.target.value as DiscountMode })} className="h-9 rounded-lg border border-slate-200 px-2 text-xs font-bold">
                      <option value="none">None</option>
                      <option value="percent">Percent</option>
                      <option value="amount">Dollars</option>
                    </select>
                  </td>
                  <td>
                    <input type="number" min={0} step="0.01" value={row.value} onChange={(event) => update(row.id, { value: Number(event.target.value) })} className="h-9 w-20 rounded-lg border border-slate-200 px-2 text-sm font-bold" />
                  </td>
                  <td>
                    <input value={row.label} onChange={(event) => update(row.id, { label: event.target.value })} placeholder="Launch offer" className="h-9 w-32 rounded-lg border border-slate-200 px-2 text-xs font-bold" />
                  </td>
                  <td className="pr-4 font-black">{money(saleOf(row))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
