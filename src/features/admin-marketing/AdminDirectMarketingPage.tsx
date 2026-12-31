import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Megaphone, Plus, Trash2 } from 'lucide-react';
import { env } from '@/config/env';
import {
  DIRECT_MARKETING_PAGE_OPTIONS,
  deleteDirectMarketingCampaign,
  fetchDirectMarketingCampaigns,
  saveDirectMarketingCampaign,
  type DirectMarketingCampaign,
  type DirectMarketingPosition,
  type DirectMarketingPropertyItem,
} from './directMarketingShared';

export function AdminDirectMarketingPage() {
  const [campaigns, setCampaigns] = useState<DirectMarketingCampaign[]>([]);
  const [countries, setCountries] = useState<Array<{ id: string; title?: string; name?: string }>>(
    [],
  );
  const [categories, setCategories] = useState<
    Array<{ id: string; title?: string; name?: string; countryId?: string }>
  >([]);
  const [selectedCountryId, setSelectedCountryId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyLogoUrl, setCompanyLogoUrl] = useState('');
  const [propertiesPageUrl, setPropertiesPageUrl] = useState('');
  const [tagline, setTagline] = useState('');
  const [targetPages, setTargetPages] = useState<string[]>(['course_subcategory']);
  const [pagePositions, setPagePositions] = useState<Record<string, DirectMarketingPosition>>({
    course_subcategory: 'top',
  });
  const [position, setPosition] = useState<DirectMarketingPosition>('top');
  const [properties, setProperties] = useState<DirectMarketingPropertyItem[]>([
    { id: 'p-1', title: '', price: '', location: '', imageUrl: '', linkUrl: '' },
  ]);
  const [fetchedProperties, setFetchedProperties] = useState<DirectMarketingPropertyItem[]>([]);
  const [fetchingProps, setFetchingProps] = useState(false);
  const [fetchMessage, setFetchMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    void fetchDirectMarketingCampaigns().then(setCampaigns);
  };

  useEffect(() => {
    load();
    void fetch(`${env.VITE_API_BASE_URL}/admin/countries`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCountries(data);
      })
      .catch(() => {});
    void fetch(`${env.VITE_API_BASE_URL}/admin/course-categories`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setCategories(data);
      })
      .catch(() => {});
  }, []);

  const togglePage = (key: string) => {
    setTargetPages((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      setPagePositions((p) => ({ ...p, [key]: p[key] ?? position }));
      return [...prev, key];
    });
  };

  const countryCategories = selectedCountryId
    ? categories.filter((c) => c.countryId === selectedCountryId)
    : categories;

  const allPageOptions: Array<{ key: string; label: string }> = [
    { key: 'home', label: 'Home Page (/)' },
    ...countryCategories.map((c) => ({ key: `cat:${c.id}`, label: c.title || c.name || c.id })),
    ...DIRECT_MARKETING_PAGE_OPTIONS,
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    setSaving(true);
    try {
      await saveDirectMarketingCampaign({
        countryId: selectedCountryId || undefined,
        companyName,
        companyLogoUrl,
        propertiesPageUrl,
        tagline,
        properties: properties.filter((p) => p.title.trim() || p.imageUrl.trim()),
        targetPages,
        pagePositions,
        position,
        active: true,
      });
      setCompanyName('');
      setCompanyLogoUrl('');
      setPropertiesPageUrl('');
      setTagline('');
      setProperties([{ id: `p-${Date.now()}`, title: '', price: '', location: '', imageUrl: '', linkUrl: '' }]);
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
          <Megaphone className="h-3.5 w-3.5" />
          Marketing · Partner Property Ads
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">Direct Marketing</h1>
        <p className="mt-1 text-xs font-medium text-slate-500">
          Add external apartment/property partner logos, links, and mini property cards to display
          as sponsored banners on selected User Side pages.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs"
      >
        <h2 className="text-sm font-black text-slate-900">Create New Property Ad Campaign</h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-xs font-bold text-slate-700">Company / Partner Name *</label>
            <input
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Sakura Apartments Japan"
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none focus:border-black"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700">Company Logo URL</label>
            <div className="mt-1 flex items-center gap-2">
              {companyLogoUrl && (
                <img
                  src={companyLogoUrl}
                  alt="Logo preview"
                  className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
                />
              )}
              <input
                value={companyLogoUrl}
                onChange={(e) => setCompanyLogoUrl(e.target.value)}
                placeholder="https://example.com/logo.png (or auto-fetch from link)"
                className="h-9 w-full flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none focus:border-black"
              />
              <button
                type="button"
                onClick={() => {
                  const raw = propertiesPageUrl.trim();
                  if (!raw) return;
                  try {
                    const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
                    setCompanyLogoUrl(
                      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`,
                    );
                  } catch {
                    // ignore invalid url
                  }
                }}
                className="h-9 shrink-0 rounded-xl bg-slate-900 px-3 text-[11px] font-bold text-[#ADFF2F] hover:opacity-90"
              >
                Auto-Get Logo
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700">Properties Page Link</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                value={propertiesPageUrl}
                onChange={(e) => setPropertiesPageUrl(e.target.value)}
                placeholder="https://partner-site.com/apartments"
                className="h-9 w-full flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none focus:border-black"
              />
              <button
                type="button"
                disabled={fetchingProps || !propertiesPageUrl.trim()}
                onClick={async () => {
                  setFetchingProps(true);
                  setFetchMessage('');
                  try {
                    const res = await fetch(
                      `${env.VITE_API_BASE_URL}/admin/direct-marketing/fetch-properties`,
                      {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ url: propertiesPageUrl }),
                      },
                    );
                    if (res.ok) {
                      const data = (await res.json()) as {
                        properties?: DirectMarketingPropertyItem[];
                      };
                      const list = data.properties ?? [];
                      setFetchedProperties(list);
                      setFetchMessage(
                        list.length > 0
                          ? `Found ${list.length} properties! Select up to 5 below.`
                          : 'No properties could be auto-extracted from this URL. You can add them manually below.',
                      );
                    } else {
                      setFetchMessage('Failed to fetch properties from this URL.');
                    }
                  } catch {
                    setFetchMessage('Network error while fetching properties.');
                  } finally {
                    setFetchingProps(false);
                  }
                }}
                className="h-9 shrink-0 rounded-xl bg-emerald-600 px-3 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {fetchingProps ? 'Fetching...' : 'Fetch Properties'}
              </button>
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700">Short Tagline</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Affordable student apartments near Tokyo stations"
              className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold outline-none focus:border-black"
            />
          </div>
        </div>

        {/* Country, Target Pages & Per-Page Position */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-slate-700">
                1. Select Country (to filter pages)
              </label>
              <select
                value={selectedCountryId}
                onChange={(e) => setSelectedCountryId(e.target.value)}
                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 outline-none focus:border-black"
              >
                <option value="" className="text-slate-900">
                  All Countries
                </option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id} className="text-slate-900">
                    {c.title || c.name || c.id}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700">Default Banner Position</label>
              <div className="mt-1.5 flex gap-2">
                {(['top', 'middle', 'bottom'] as DirectMarketingPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={`rounded-full px-3.5 py-1 text-[11px] font-extrabold capitalize transition ${
                      position === pos
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">
              2. Display on Pages &amp; Choose Position (Top / Middle / Bottom per page)
            </label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {allPageOptions.map((opt) => {
                const selected = targetPages.includes(opt.key);
                const pagePos = pagePositions[opt.key] ?? position;
                return (
                  <div
                    key={opt.key}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                      selected ? 'border-black bg-white shadow-2xs' : 'border-slate-200 bg-white/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePage(opt.key)}
                      className="flex items-center gap-2 text-left text-xs font-extrabold text-slate-800"
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border text-[10px] ${
                          selected
                            ? 'border-black bg-black text-[#ADFF2F]'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {selected ? '✓' : ''}
                      </span>
                      <span>{opt.label}</span>
                    </button>

                    {selected && (
                      <div className="flex gap-1">
                        {(['top', 'middle', 'bottom'] as DirectMarketingPosition[]).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() =>
                              setPagePositions((prev) => ({ ...prev, [opt.key]: pos }))
                            }
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                              pagePos === pos
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {pos}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {fetchMessage && (
          <p className="text-xs font-bold text-slate-700">{fetchMessage}</p>
        )}

        {/* Fetched Properties Selector (Max 5) */}
        {fetchedProperties.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <p className="text-xs font-extrabold text-emerald-900">
              Select Properties from Website (Max 5):{' '}
              {properties.filter((p) => p.title.trim() || p.imageUrl.trim()).length} / 5 selected
            </p>
            <select
              value=""
              onChange={(e) => {
                const picked = fetchedProperties.find((p) => p.id === e.target.value);
                if (!picked) return;
                setProperties((prev) => {
                  const nonEmpty = prev.filter((p) => p.title.trim() || p.imageUrl.trim());
                  if (nonEmpty.length >= 5) return prev;
                  if (nonEmpty.some((p) => p.linkUrl === picked.linkUrl)) return prev;
                  return [...nonEmpty, picked];
                });
              }}
              className="h-9 w-full rounded-xl border border-emerald-300 bg-white px-3 text-xs font-bold outline-none"
            >
              <option value="">-- Choose a fetched property to add (max 5) --</option>
              {fetchedProperties.map((fp) => (
                <option key={fp.id} value={fp.id}>
                  {fp.title} {fp.price ? `(${fp.price})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Properties */}
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800">
              Mini Property Cards ({properties.length})
            </span>
            <button
              type="button"
              onClick={() =>
                setProperties((prev) => [
                  ...prev,
                  { id: `p-${Date.now()}`, title: '', price: '', location: '', imageUrl: '', linkUrl: '' },
                ])
              }
              className="inline-flex items-center gap-1 rounded-xl bg-black px-3 py-1 text-[11px] font-bold text-[#ADFF2F]"
            >
              <Plus className="h-3 w-3" />
              Add Property
            </button>
          </div>

          {properties.map((prop, idx) => (
            <div key={prop.id} className="grid gap-2 rounded-xl bg-white p-2.5 sm:grid-cols-5">
              <input
                value={prop.title}
                onChange={(e) => {
                  const next = [...properties];
                  next[idx] = { ...prop, title: e.target.value };
                  setProperties(next);
                }}
                placeholder="Property Title"
                className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold"
              />
              <input
                value={prop.price}
                onChange={(e) => {
                  const next = [...properties];
                  next[idx] = { ...prop, price: e.target.value };
                  setProperties(next);
                }}
                placeholder="Price (e.g. ¥65,000/mo)"
                className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold"
              />
              <input
                value={prop.location}
                onChange={(e) => {
                  const next = [...properties];
                  next[idx] = { ...prop, location: e.target.value };
                  setProperties(next);
                }}
                placeholder="Location (e.g. Shinjuku)"
                className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold"
              />
              <input
                value={prop.imageUrl}
                onChange={(e) => {
                  const next = [...properties];
                  next[idx] = { ...prop, imageUrl: e.target.value };
                  setProperties(next);
                }}
                placeholder="Image URL"
                className="h-8 rounded-lg border border-slate-200 px-2 text-xs font-semibold"
              />
              <div className="flex gap-1">
                <input
                  value={prop.linkUrl}
                  onChange={(e) => {
                    const next = [...properties];
                    next[idx] = { ...prop, linkUrl: e.target.value };
                    setProperties(next);
                  }}
                  placeholder="Property Link URL"
                  className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs font-semibold"
                />
                {properties.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setProperties((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg bg-rose-50 px-2 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-black px-5 text-xs font-extrabold text-[#ADFF2F] hover:opacity-90 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Publish Direct Marketing Ad'}
        </button>
      </form>

      {/* Active Campaigns */}
      <div className="space-y-3">
        <h2 className="text-sm font-black text-slate-900">
          Saved Campaigns ({campaigns.length})
        </h2>
        {campaigns.map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="flex items-center gap-3">
              {c.companyLogoUrl ? (
                <img
                  src={c.companyLogoUrl}
                  alt={c.companyName}
                  className="h-10 w-10 rounded-xl border border-slate-200 object-contain p-1"
                />
              ) : (
                <Building2 className="h-8 w-8 text-amber-500" />
              )}
              <div>
                <p className="text-sm font-extrabold text-slate-900">{c.companyName}</p>
                <p className="text-[11px] font-semibold text-slate-500">
                  Pages: {c.targetPages.join(', ')} · Position: {c.position} ·{' '}
                  {c.properties.length} properties
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {c.propertiesPageUrl && (
                <a
                  href={c.propertiesPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Link
                </a>
              )}
              <button
                type="button"
                onClick={() => void deleteDirectMarketingCampaign(c.id).then(load)}
                className="rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
