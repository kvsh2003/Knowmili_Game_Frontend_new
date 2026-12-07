import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Edit3, Globe2, Lock, Plus, Search, Trash2, Unlock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

export interface CountryRecord {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  tagline: string;
  flagEmoji: string;
  accentColor: string;
  isLocked: boolean;
  status: string;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

const ACCENT_PRESETS = [
  { label: 'Purple', hex: '#000000' },
  { label: 'Blue', hex: '#0B5FFF' },
  { label: 'Emerald', hex: '#10B981' },
  { label: 'Amber', hex: '#F59E0B' },
  { label: 'Rose', hex: '#E11D48' },
  { label: 'Red', hex: '#EF4444' },
];

const EMPTY_FORM = {
  code: '',
  name: '',
  nativeName: '',
  tagline: '',
  flagEmoji: '',
  accentColor: '#000000',
  isLocked: false,
  status: 'PUBLISHED',
  displayOrder: 1,
};

export function AdminCountriesPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [lockFilter, setLockFilter] = useState<'ALL' | 'OPEN' | 'LOCKED'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: countries = [], isLoading } = useQuery<CountryRecord[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`);
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryRecord[];
    },
  });

  const invalidateCountries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-countries'] }),
      queryClient.invalidateQueries({ queryKey: ['public-catalog-countries'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: typeof EMPTY_FORM) => {
      const url = editingId
        ? `${env.VITE_API_BASE_URL}/admin/countries/${editingId}`
        : `${env.VITE_API_BASE_URL}/admin/countries`;
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          code: payload.code.trim().toUpperCase(),
          name: payload.name.trim(),
          nativeName: payload.nativeName.trim(),
          tagline: payload.tagline.trim(),
          flagEmoji: payload.flagEmoji.trim(),
          displayOrder: Number(payload.displayOrder) || 1,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(err.message || 'Failed to save country');
      }
      return res.json();
    },
    onSuccess: async () => {
      await invalidateCountries();
      setFeedback({
        type: 'success',
        text: editingId ? 'Country updated successfully.' : 'New country added successfully.',
      });
      setEditingId(null);
      setForm({ ...EMPTY_FORM, displayOrder: countries.length + 1 });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const patchCountryMutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<Pick<CountryRecord, 'isLocked' | 'status' | 'displayOrder'>>;
    }) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(err.message || 'Failed to update country');
      }
      return res.json();
    },
    onSuccess: async () => {
      await invalidateCountries();
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete country');
      return res.json();
    },
    onSuccess: async () => {
      await invalidateCountries();
      setFeedback({ type: 'success', text: 'Country deleted.' });
      if (editingId) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return countries.filter((c) => {
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.nativeName.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q);
      const matchesLock =
        lockFilter === 'ALL' ||
        (lockFilter === 'LOCKED' && c.isLocked) ||
        (lockFilter === 'OPEN' && !c.isLocked);
      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
      return matchesQuery && matchesLock && matchesStatus;
    });
  }, [countries, lockFilter, search, statusFilter]);

  const stats = useMemo(() => {
    const total = countries.length;
    const open = countries.filter((c) => !c.isLocked).length;
    const locked = countries.filter((c) => c.isLocked).length;
    const published = countries.filter((c) => c.status === 'PUBLISHED').length;
    return { total, open, locked, published };
  }, [countries]);

  const handleEdit = (country: CountryRecord) => {
    setEditingId(country.id);
    setForm({
      code: country.code,
      name: country.name,
      nativeName: country.nativeName ?? '',
      tagline: country.tagline ?? '',
      flagEmoji: country.flagEmoji ?? '',
      accentColor: country.accentColor || '#000000',
      isLocked: country.isLocked,
      status: country.status || 'PUBLISHED',
      displayOrder: country.displayOrder || 1,
    });
    setFeedback(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, displayOrder: countries.length + 1 });
    setFeedback(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      setFeedback({ type: 'error', text: 'Country Code and Country Name are required.' });
      return;
    }
    saveMutation.mutate(form);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-[#000000] uppercase">
            <Globe2 className="h-3.5 w-3.5" />
            Course Management • Country Control
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Country Management</h1>
          <p className="text-xs text-slate-500">
            Add countries, edit names &amp; taglines, and manually lock or unlock countries across
            the entire learning platform.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700">
            Total: {stats.total}
          </span>
          <span className="rounded-xl bg-emerald-50 px-3 py-1.5 text-emerald-700">
            Open: {stats.open}
          </span>
          <span className="rounded-xl bg-amber-50 px-3 py-1.5 text-amber-700">
            Locked: {stats.locked}
          </span>
          <span className="rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-[#000000]">
            Published: {stats.published}
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl  px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? '-emerald-200 bg-emerald-50 text-emerald-800'
              : '-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Add / Edit Country Form + Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl  -slate-200 bg-white p-6 shadow-md shadow-black/5 lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              {editingId ? 'Edit Country' : 'Add New Country'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Country Code *
              </label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. JP, KR, SG"
                maxLength={10}
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-bold uppercase"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Country Name *
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Japan"
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Native Name
              </label>
              <input
                value={form.nativeName}
                onChange={(e) => setForm({ ...form, nativeName: e.target.value })}
                placeholder="e.g. 日本, 대한민국"
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Flag Emoji
              </label>
              <input
                value={form.flagEmoji}
                onChange={(e) => setForm({ ...form, flagEmoji: e.target.value })}
                placeholder="e.g. 🇯🇵"
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Tagline / Subtitle
            </label>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              placeholder="e.g. JLPT, JFT-Basic & SSW Skill Tests"
              className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold text-slate-600 uppercase">
              Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setForm({ ...form, accentColor: preset.hex })}
                  title={preset.label}
                  className={`h-7 w-7 rounded-full -2 transition ${
                    form.accentColor === preset.hex
                      ? 'scale-110 -slate-900'
                      : '-white shadow-md shadow-black/5'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              ))}
              <input
                type="color"
                value={form.accentColor}
                onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                aria-label="Custom color"
                className="h-8 w-10 cursor-pointer rounded-lg  -slate-200 bg-white p-0.5"
              />
              <span className="font-mono text-xs font-semibold text-slate-500">
                {form.accentColor}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Order
              </label>
              <input
                type="number"
                min={1}
                value={form.displayOrder}
                onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) || 1 })}
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Access Control
              </label>
              <select
                value={form.isLocked ? 'LOCKED' : 'OPEN'}
                onChange={(e) => setForm({ ...form, isLocked: e.target.value === 'LOCKED' })}
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              >
                <option value="OPEN">Open (Unlocked)</option>
                <option value="LOCKED">Locked</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Visibility
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="h-10 w-full rounded-xl  -slate-200 px-3 text-xs font-semibold"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                disabled={saveMutation.isPending}
                className="h-10 w-full rounded-xl bg-[#000000] text-xs font-bold text-white hover:bg-[#6844BF]"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {saveMutation.isPending ? 'Saving...' : editingId ? 'Update' : 'Add Country'}
              </Button>
            </div>
          </div>
        </form>

        {/* Live Card Preview */}
        <div className="flex flex-col justify-center rounded-2xl  -black/10 bg-[#F6FDE8] p-6 lg:col-span-5">
          <span className="text-[11px] font-bold tracking-wide text-[#000000] uppercase">
            Live Public Selector Preview
          </span>
          <div className="mt-4 rounded-2xl -2  bg-white p-4 shadow-md shadow-black/10">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                  style={{ backgroundColor: form.accentColor || '#000000' }}
                >
                  {form.flagEmoji ? `${form.flagEmoji} ` : ''}
                  {form.code || 'XX'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-[#11183C]">
                      {form.name || 'Country Name'}
                    </h3>
                    {form.nativeName && (
                      <span className="text-xs font-semibold text-[#5A6282]">
                        {form.nativeName}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#5A6282]">
                    {form.tagline || 'Country courses & skill test tracks'}
                  </p>
                </div>
              </div>

              {form.isLocked ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                  <Lock className="h-3.5 w-3.5" />
                  Locked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#2E7D1B]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Open
                </span>
              )}
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Only <strong>PUBLISHED</strong> countries appear on the public{' '}
            <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px]">/courses</code>{' '}
            page. Locked countries cannot be opened by students until you unlock them here.
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by country name, code, native name, or tagline..."
            className="h-9 w-full rounded-xl  -slate-200 pr-3 pl-9 text-xs"
          />
        </div>

        <select
          value={lockFilter}
          onChange={(e) => setLockFilter(e.target.value as 'ALL' | 'OPEN' | 'LOCKED')}
          className="h-9 rounded-xl  -slate-200 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Lock States</option>
          <option value="OPEN">Open Only</option>
          <option value="LOCKED">Locked Only</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PUBLISHED' | 'DRAFT')}
          className="h-9 rounded-xl  -slate-200 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="DRAFT">DRAFT</option>
        </select>
      </div>

      {/* Countries Table / List */}
      {isLoading ? (
        <div className="rounded-2xl  -slate-200 bg-white p-10 text-center text-xs text-slate-500">
          Loading countries...
        </div>
      ) : filteredCountries.length === 0 ? (
        <div className="rounded-2xl  -dashed -slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No countries match your current filters.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredCountries.map((country) => (
            <div
              key={country.id}
              className={`flex flex-col justify-between gap-4 rounded-2xl  bg-white p-5 shadow-md shadow-black/5 transition ${
                country.isLocked ? '-slate-200 bg-slate-50/40' : '-black/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                    style={{
                      backgroundColor: country.isLocked
                        ? '#94A3B8'
                        : country.accentColor || '#000000',
                    }}
                  >
                    {country.flagEmoji ? `${country.flagEmoji} ` : ''}
                    {country.code}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900">{country.name}</h3>
                      {country.nativeName && (
                        <span className="text-xs font-semibold text-slate-500">
                          {country.nativeName}
                        </span>
                      )}
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                        #{country.displayOrder}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {country.tagline || 'No tagline set'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      country.isLocked
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {country.isLocked ? (
                      <>
                        <Lock className="h-3 w-3" /> Locked
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3 w-3" /> Open
                      </>
                    )}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      country.status === 'PUBLISHED'
                        ? 'bg-[#ADFF2F]/30 text-[#000000]'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {country.status}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 -t -slate-100 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={patchCountryMutation.isPending}
                    onClick={() =>
                      patchCountryMutation.mutate({
                        id: country.id,
                        patch: { isLocked: !country.isLocked },
                      })
                    }
                    className={`h-8 rounded-lg text-xs font-bold ${
                      country.isLocked
                        ? '-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : '-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    {country.isLocked ? (
                      <>
                        <Unlock className="mr-1 h-3.5 w-3.5" />
                        Unlock Country
                      </>
                    ) : (
                      <>
                        <Lock className="mr-1 h-3.5 w-3.5" />
                        Lock Country
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={patchCountryMutation.isPending}
                    onClick={() =>
                      patchCountryMutation.mutate({
                        id: country.id,
                        patch: {
                          status: country.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                        },
                      })
                    }
                    className="h-8 rounded-lg text-xs font-bold"
                  >
                    {country.status === 'PUBLISHED' ? 'Move to Draft' : 'Publish'}
                  </Button>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleEdit(country)}
                    className="h-8 rounded-lg text-xs font-bold"
                  >
                    <Edit3 className="mr-1 h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={deleteMutation.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete country "${country.name} (${country.code})"?`)) {
                        deleteMutation.mutate(country.id);
                      }
                    }}
                    className="h-8 rounded-lg -rose-200 text-xs font-bold text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
