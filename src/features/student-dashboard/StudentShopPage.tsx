import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Diamond, Gem, Heart, ShoppingBag, Timer, Zap } from 'lucide-react';
import { env } from '@/config/env';
import { broadcastEconomyUpdate, type UserEconomyWallet } from '@/features/economy/economyShared';
import { useAuthStore } from '@/stores/auth.store';

type ProductType = 'DIAMONDS' | 'HEARTS' | 'GEMS' | 'XP' | 'LESSON_FREE_TIME';

interface ShopProduct {
  id: string;
  name: string;
  description: string;
  productType: ProductType;
  amount: number;
  priceUsd: number;
  listPriceUsd?: number;
  active: boolean;
}

interface ExamLevelOption {
  id: string;
  subCategoryTitle: string;
  levelNumber: number;
  levelTitle: string;
}

const ICONS = {
  DIAMONDS: Diamond,
  HEARTS: Heart,
  GEMS: Gem,
  XP: Zap,
  LESSON_FREE_TIME: Timer,
};

export function StudentShopPage() {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [cardholderName, setCardholderName] = useState(user?.displayName ?? '');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['shop-products'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/shop/products`, { cache: 'no-store' });
      if (!res.ok) return [];
      const body = (await res.json()) as { products?: ShopProduct[] };
      return body.products ?? [];
    },
  });

  const { data: lessons = [] } = useQuery({
    queryKey: ['shop-lessons'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/exam-levels`, { cache: 'no-store' });
      if (!res.ok) return [];
      return (await res.json()) as ExamLevelOption[];
    },
  });

  const selected = products.find((product) => product.id === selectedId) ?? null;

  const buy = useMutation({
    mutationFn: async () => {
      if (!user?.id || !selected) throw new Error('Choose a product.');
      const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/shop/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          productId: selected.id,
          lessonId: selected.productType === 'LESSON_FREE_TIME' ? lessonId : undefined,
          cardholderName,
          cardNumber,
          expiry,
          cvc,
        }),
      });
      const body = (await res.json()) as { message?: string | string[]; granted?: string; wallet?: UserEconomyWallet };
      if (!res.ok) {
        const raw = body.message;
        throw new Error(Array.isArray(raw) ? raw.join(', ') : raw || 'Payment could not be completed.');
      }
      return body;
    },
    onSuccess: async (body) => {
      if (body.wallet && user?.id) {
        queryClient.setQueryData(['economy-wallet', user.id], body.wallet);
        broadcastEconomyUpdate();
      }
      setNote(`${selected?.name ?? 'Product'} is yours. ${body.granted ?? ''}`);
      setError('');
      setCardNumber('');
      setCvc('');
    },
    onError: (err: Error) => {
      setError(err.message);
      setNote('');
    },
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-md shadow-black/5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ADFF2F]/40">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Shop</h1>
            <p className="text-sm text-[#5A6282]">
              Buy diamonds, hearts, gems, XP, or free time for one lesson. Each product is bought on its own.
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm font-bold text-slate-500">Loading the shop…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {products.map((product) => {
              const Icon = ICONS[product.productType];
              const active = product.id === selectedId;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(product.id);
                    setNote('');
                    setError('');
                  }}
                  className={`rounded-[28px] bg-white p-5 text-left shadow-md shadow-black/5 ${active ? 'ring-2 ring-[#ADFF2F]' : ''}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <Icon className="h-5 w-5" />
                    <span className="font-black">
                      {(product.listPriceUsd ?? product.priceUsd) > product.priceUsd && (
                        <span className="mr-2 text-sm text-slate-400 line-through">${(product.listPriceUsd ?? 0).toFixed(2)}</span>
                      )}
                      ${product.priceUsd.toFixed(2)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-black">{product.name}</h2>
                  <p className="mt-1 text-sm text-slate-500">{product.description}</p>
                </button>
              );
            })}
          </div>

          <form
            className="rounded-[28px] bg-[#11183C] p-5 text-white"
            onSubmit={(event) => {
              event.preventDefault();
              buy.mutate();
            }}
          >
            <h2 className="text-lg font-black">{selected ? `Buy ${selected.name}` : 'Choose a product'}</h2>
            <p className="mt-1 text-sm text-white/70">
              {selected?.productType === 'LESSON_FREE_TIME'
                ? 'Pick the lesson. For this time, that lesson does not spend Gems.'
                : 'Pay once and the product is added to your account.'}
            </p>
            {selected?.productType === 'LESSON_FREE_TIME' && (
              <label className="mt-4 block text-xs font-extrabold">
                Lesson
                <select
                  value={lessonId}
                  onChange={(event) => setLessonId(event.target.value)}
                  className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold text-black"
                >
                  <option value="">Select a lesson</option>
                  {lessons.map((lesson) => (
                    <option key={lesson.id} value={lesson.id}>
                      {lesson.subCategoryTitle} · Level {lesson.levelNumber}
                      {lesson.levelTitle ? ` · ${lesson.levelTitle}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="mt-4 block text-xs font-extrabold">
              Name on card
              <input value={cardholderName} onChange={(event) => setCardholderName(event.target.value)} className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold text-black" />
            </label>
            <label className="mt-3 block text-xs font-extrabold">
              Card number
              <input value={cardNumber} onChange={(event) => setCardNumber(event.target.value)} placeholder="4242 4242 4242 4242" className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold text-black" />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-xs font-extrabold">
                Expiry
                <input value={expiry} onChange={(event) => setExpiry(event.target.value)} placeholder="12/28" className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold text-black" />
              </label>
              <label className="text-xs font-extrabold">
                CVC
                <input value={cvc} onChange={(event) => setCvc(event.target.value)} placeholder="123" className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold text-black" />
              </label>
            </div>
            {error && <p className="mt-3 text-sm font-bold text-[#FFB4B4]">{error}</p>}
            {note && <p className="mt-3 text-sm font-bold text-[#ADFF2F]">{note}</p>}
            <button
              type="submit"
              disabled={!selected || buy.isPending}
              className="mt-4 h-11 w-full rounded-full bg-[#ADFF2F] text-sm font-extrabold text-black disabled:opacity-50"
            >
              {buy.isPending ? 'Paying…' : selected ? `Pay $${selected.priceUsd.toFixed(2)}` : 'Select a product'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
