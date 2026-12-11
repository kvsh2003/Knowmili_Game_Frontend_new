import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2 } from 'lucide-react';
import { env } from '@/config/env';

type ProductType = 'DIAMONDS' | 'HEARTS' | 'GEMS' | 'XP' | 'LESSON_FREE_TIME';

interface ShopProduct {
  id: string;
  name: string;
  description: string;
  productType: ProductType;
  amount: number;
  priceUsd: number;
  active: boolean;
  sortOrder: number;
}

const TYPES: Array<{ id: ProductType; label: string }> = [
  { id: 'DIAMONDS', label: 'Diamonds' },
  { id: 'HEARTS', label: 'Hearts' },
  { id: 'GEMS', label: 'Gems' },
  { id: 'XP', label: 'XP' },
  { id: 'LESSON_FREE_TIME', label: 'Lesson free time (minutes)' },
];

export function AdminShopPage() {
  const queryClient = useQueryClient();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [note, setNote] = useState('');

  const { data, isFetched } = useQuery({
    queryKey: ['admin-shop-products'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/shop/products?all=1`, { cache: 'no-store' });
      if (!res.ok) return { products: [] as ShopProduct[] };
      return (await res.json()) as { products: ShopProduct[] };
    },
  });

  useEffect(() => {
    if (isFetched && data) setProducts(data.products);
  }, [data, isFetched]);

  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/shop/products`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          products: products.map((product, index) => ({ ...product, sortOrder: index + 1 })),
        }),
      });
      const body = (await res.json()) as { message?: string | string[]; products?: ShopProduct[] };
      if (!res.ok) {
        const raw = body.message;
        throw new Error(Array.isArray(raw) ? raw.join(', ') : raw || 'Could not save the shop.');
      }
      return body.products ?? [];
    },
    onSuccess: async (saved) => {
      setProducts(saved);
      setNote('Shop products are saved.');
      await queryClient.invalidateQueries({ queryKey: ['admin-shop-products'] });
      await queryClient.invalidateQueries({ queryKey: ['shop-products'] });
    },
    onError: (err: Error) => setNote(err.message),
  });

  const update = (id: string, patch: Partial<ShopProduct>) => {
    setProducts((current) => current.map((product) => (product.id === id ? { ...product, ...patch } : product)));
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Shop</h1>
          <p className="text-sm text-slate-500">
            Add the diamonds, hearts, gems, XP, and lesson free-time products sold in the student shop.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              setProducts((current) => [
                ...current,
                {
                  id: `shop-${Date.now()}`,
                  name: 'New product',
                  description: '',
                  productType: 'GEMS',
                  amount: 10,
                  priceUsd: 0.99,
                  active: true,
                  sortOrder: current.length + 1,
                },
              ])
            }
            className="inline-flex h-10 items-center gap-1 rounded-full bg-white px-4 text-sm font-extrabold shadow"
          >
            <Plus className="h-4 w-4" /> Add product
          </button>
          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending}
            className="inline-flex h-10 items-center gap-1 rounded-full bg-[#ADFF2F] px-4 text-sm font-extrabold text-black"
          >
            <Save className="h-4 w-4" /> {save.isPending ? 'Saving…' : 'Save shop'}
          </button>
        </div>
      </div>
      {note && <p className="text-sm font-bold">{note}</p>}
      <div className="space-y-3">
        {products.map((product) => (
          <article key={product.id} className="grid gap-3 rounded-[28px] bg-white p-4 shadow-md shadow-black/5 md:grid-cols-6">
            <label className="text-xs font-extrabold text-slate-500 md:col-span-2">
              Name
              <input value={product.name} onChange={(event) => update(product.id, { name: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-black" />
            </label>
            <label className="text-xs font-extrabold text-slate-500">
              Sells
              <select value={product.productType} onChange={(event) => update(product.id, { productType: event.target.value as ProductType })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-black">
                {TYPES.map((type) => (
                  <option key={type.id} value={type.id}>{type.label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-extrabold text-slate-500">
              Amount
              <input type="number" min={1} value={product.amount} onChange={(event) => update(product.id, { amount: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-black" />
            </label>
            <label className="text-xs font-extrabold text-slate-500">
              Price USD
              <input type="number" min={0} step="0.01" value={product.priceUsd} onChange={(event) => update(product.id, { priceUsd: Number(event.target.value) })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-black" />
            </label>
            <div className="flex items-end justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-extrabold">
                <input type="checkbox" checked={product.active} onChange={(event) => update(product.id, { active: event.target.checked })} />
                On sale
              </label>
              <button type="button" onClick={() => setProducts((current) => current.filter((item) => item.id !== product.id))} className="rounded-full p-2 text-slate-400">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <label className="text-xs font-extrabold text-slate-500 md:col-span-6">
              Description
              <input value={product.description} onChange={(event) => update(product.id, { description: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold text-black" />
            </label>
          </article>
        ))}
      </div>
    </section>
  );
}
