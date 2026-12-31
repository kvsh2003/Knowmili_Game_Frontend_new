import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Copy,
  Eye,
  KeyRound,
  Mail,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { env } from '@/config/env';

interface Subscriber {
  id: string;
  email: string;
  name: string;
  role: string;
  country?: string;
  marketingOptIn?: boolean;
  createdAt: string;
}

interface EmailCampaign {
  id: string;
  subject: string;
  body: string;
  senderEmail: string;
  status: 'DRAFT' | 'SENT';
  sentCount: number;
  sentAt: string | null;
}

type CountryCode = 'LK' | 'JP' | 'NP' | 'VN' | 'ID' | 'IN';
type CampaignPresetId =
  | 'welcome'
  | 'daily'
  | 'weekly'
  | 'exam'
  | 'courses'
  | 'offers'
  | 'reengage';

const COUNTRY_CONFIGS: Record<
  CountryCode,
  { flag: string; name: string; lang: string; headline: string; sub: string; cta: string }
> = {
  LK: {
    flag: '🇱🇰',
    name: 'Sri Lanka',
    lang: 'Sinhala / English',
    headline: 'Your journey to Japan starts here.',
    sub: 'Learn Japanese at your own pace — JLPT, JFT-Basic & SSW.',
    cta: 'Start learning',
  },
  JP: {
    flag: '🇯🇵',
    name: 'Japan',
    lang: 'Japanese / English',
    headline: '日本語スキルを次のレベルへ。',
    sub: 'Improve your Japanese & pass your exams faster.',
    cta: '学習を始める',
  },
  NP: {
    flag: '🇳🇵',
    name: 'Nepal',
    lang: 'Nepali / English',
    headline: 'जापान यात्राको सुरुवात यहाँबाट।',
    sub: 'Master JLPT, JFT-Basic & SSW with interactive lessons.',
    cta: 'Start learning',
  },
  VN: {
    flag: '🇻🇳',
    name: 'Vietnam',
    lang: 'Vietnamese',
    headline: 'Hành trình đến Nhật Bản bắt đầu từ đây.',
    sub: 'Học tiếng Nhật theo tốc độ của riêng bạn.',
    cta: 'Bắt đầu học',
  },
  ID: {
    flag: '🇮🇩',
    name: 'Indonesia',
    lang: 'Indonesian',
    headline: 'Perjalanan Anda ke Jepang dimulai di sini.',
    sub: 'Belajar bahasa Jepang dengan mudah & menyenangkan.',
    cta: 'Mulai belajar',
  },
  IN: {
    flag: '🇮🇳',
    name: 'India',
    lang: 'English',
    headline: 'Your journey to Japan starts here.',
    sub: 'Build your Japanese skills for JLPT, SSW & careers.',
    cta: 'Start learning',
  },
};

const CAMPAIGN_PRESETS: Array<{ id: CampaignPresetId; label: string; subject: string }> = [
  { id: 'welcome', label: 'Welcome Email', subject: 'Welcome to Knowmili — Your journey to Japan starts here!' },
  { id: 'daily', label: 'Daily Learning', subject: "Today's Japanese Words & Kanji Practice" },
  { id: 'weekly', label: 'Weekly Progress', subject: 'Your Weekly Japanese Learning Report' },
  { id: 'exam', label: 'Exam Preparation', subject: 'JLPT & SSW Practice Questions Ready!' },
  { id: 'courses', label: 'Course Recommendations', subject: 'Recommended Japanese Courses for Your Level' },
  { id: 'offers', label: 'Special Offers', subject: 'Special Discount on Knowmili Plans!' },
  { id: 'reengage', label: 'Re-engagement', subject: 'We miss you! Continue your Japanese streak today' },
];

function buildResponsiveEmailHtml(params: {
  country: CountryCode;
  headline: string;
  sub: string;
  cta: string;
  bodyText: string;
}) {
  const cfg = COUNTRY_CONFIGS[params.country];
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#f4f7f2;font-family:Arial,sans-serif;color:#0f172a;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="padding:20px 24px;border-bottom:1px solid #f1f5f9;">
        <strong style="font-size:20px;">🐶 knowmili</strong>
        <span style="margin-left:8px;background:#dcfce7;color:#166534;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:bold;">${cfg.flag} ${cfg.name}</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 24px;background:linear-gradient(135deg,#ecfdf5,#dcfce7);">
        <h1 style="margin:0 0 10px;font-size:26px;line-height:1.2;">${params.headline}</h1>
        <p style="margin:0 0 18px;font-size:14px;color:#334155;">${params.sub}</p>
        <p style="margin:0 0 18px;font-size:13px;color:#475569;white-space:pre-line;">${params.bodyText}</p>
        <a href="http://localhost:5173/explore" style="display:inline-block;background:#047857;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:bold;font-size:14px;">${params.cta}</a>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 24px;text-align:center;">
        <p style="margin:0 0 12px;font-weight:bold;font-size:16px;">Choose your next step</p>
        <table width="100%" cellpadding="6">
          <tr>
            <td style="background:#f8fafc;border-radius:12px;padding:12px;font-size:12px;font-weight:bold;">🗻 JLPT N5 & N4</td>
            <td style="background:#f8fafc;border-radius:12px;padding:12px;font-size:12px;font-weight:bold;">📋 JFT-Basic</td>
            <td style="background:#f8fafc;border-radius:12px;padding:12px;font-size:12px;font-weight:bold;">⛑️ SSW Preparation</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#f8fafc;text-align:center;font-size:11px;color:#64748b;">
        <strong>knowmili.com</strong><br/>
        <a href="http://localhost:5173/preferences" style="color:#0f172a;">Manage preferences</a> ·
        <a href="http://localhost:5173/unsubscribe" style="color:#0f172a;">Unsubscribe</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function AdminEmailMarketingPage() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
  const [apiKey, setApiKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [search, setSearch] = useState('');
  const [audienceMode, setAudienceMode] = useState<'all' | 'opt_in'>('opt_in');
  const [senderEmail, setSenderEmail] = useState(
    () => localStorage.getItem('knowmili_sender_email') || '',
  );

  const [country, setCountry] = useState<CountryCode>('LK');
  const [preset, setPreset] = useState<CampaignPresetId>('welcome');
  const [subject, setSubject] = useState(CAMPAIGN_PRESETS[0]!.subject);
  const [headline, setHeadline] = useState(COUNTRY_CONFIGS.LK.headline);
  const [subtext, setSubtext] = useState(COUNTRY_CONFIGS.LK.sub);
  const [ctaText, setCtaText] = useState(COUNTRY_CONFIGS.LK.cta);
  const [body, setBody] = useState('Build your Japanese skills, one lesson at a time.');
  const [previewTab, setPreviewTab] = useState<'visual' | 'html'>('visual');
  const [customHtml, setCustomHtml] = useState<string>(() =>
    buildResponsiveEmailHtml({
      country: 'LK',
      headline: COUNTRY_CONFIGS.LK.headline,
      sub: COUNTRY_CONFIGS.LK.sub,
      cta: COUNTRY_CONFIGS.LK.cta,
      bodyText: 'Build your Japanese skills, one lesson at a time.',
    }),
  );
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const loadAll = () => {
    void fetch(`${env.VITE_API_BASE_URL}/admin/email-marketing/subscribers`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setSubscribers(d))
      .catch(() => {});
    void fetch(`${env.VITE_API_BASE_URL}/admin/email-marketing/campaigns`)
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setCampaigns(d))
      .catch(() => {});
    void fetch(`${env.VITE_API_BASE_URL}/admin/email-marketing/api-key`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { apiKey?: string } | null) => {
        if (d?.apiKey) setApiKey(d.apiKey);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  const targetSubscribers = useMemo(() => {
    const base =
      audienceMode === 'opt_in'
        ? subscribers.filter((s) => s.marketingOptIn !== false)
        : subscribers;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.email.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q),
    );
  }, [subscribers, audienceMode, search]);

  const htmlCode = customHtml;

  const syncTemplateFromBuilder = (
    nextCountry: CountryCode,
    nextHeadline: string,
    nextSub: string,
    nextCta: string,
    nextBody: string,
  ) => {
    setCustomHtml(
      buildResponsiveEmailHtml({
        country: nextCountry,
        headline: nextHeadline,
        sub: nextSub,
        cta: nextCta,
        bodyText: nextBody,
      }),
    );
  };

  const handleCampaign = async (sendNow: boolean) => {
    if (!subject.trim()) return;
    setSending(true);
    setNotice('');
    try {
      localStorage.setItem('knowmili_sender_email', senderEmail);
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/email-marketing/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          body: htmlCode,
          senderEmail,
          sendNow,
          recipients: targetSubscribers.map((s) => s.email),
        }),
      });
      if (res.ok) {
        setNotice(
          sendNow
            ? `Responsive HTML campaign sent to ${targetSubscribers.length} users!`
            : 'Campaign saved as Draft.',
        );
        loadAll();
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
          <Mail className="h-3.5 w-3.5" />
          Marketing · Responsive Email Studio
        </span>
        <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">Email Marketing</h1>
      </div>

      {/* External Website API Key (Top) */}
      <div className="rounded-3xl border border-slate-200 bg-slate-950 p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#ADFF2F]" />
            <h2 className="text-sm font-black">External Website Sync API Key</h2>
          </div>
          <button
            type="button"
            onClick={() =>
              void fetch(`${env.VITE_API_BASE_URL}/admin/email-marketing/api-key/regenerate`, {
                method: 'POST',
              })
                .then((r) => (r.ok ? r.json() : null))
                .then((d: { apiKey?: string } | null) => {
                  if (d?.apiKey) setApiKey(d.apiKey);
                })
            }
            className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3 w-3" />
            Regenerate Key
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code className="rounded-xl bg-white/10 px-3 py-2 font-mono text-xs text-[#ADFF2F]">
            {apiKey || 'Loading...'}
          </code>
          <button
            type="button"
            onClick={() => {
              if (!apiKey) return;
              void navigator.clipboard.writeText(apiKey);
              setCopiedKey(true);
              setTimeout(() => setCopiedKey(false), 1800);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[#ADFF2F] px-3 py-2 text-xs font-extrabold text-black"
          >
            <Copy className="h-3.5 w-3.5" />
            {copiedKey ? 'Copied!' : 'Copy Key'}
          </button>
          <input
            type="email"
            value={senderEmail}
            onChange={(e) => setSenderEmail(e.target.value)}
            placeholder="Connected Sender Email (e.g. hello@knowmili.com)"
            className="h-9 flex-1 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white placeholder:text-slate-400 outline-none"
          />
          {senderEmail.includes('@') && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Connected
            </span>
          )}
        </div>
      </div>

      {/* Country & Campaign Presets */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <h2 className="text-sm font-black text-slate-900">1. Country &amp; Campaign Setup</h2>

          <div>
            <label className="text-xs font-bold text-slate-700">Target Country &amp; Language</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {(Object.keys(COUNTRY_CONFIGS) as CountryCode[]).map((code) => {
                const cfg = COUNTRY_CONFIGS[code];
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setCountry(code);
                      setHeadline(cfg.headline);
                      setSubtext(cfg.sub);
                      setCtaText(cfg.cta);
                      syncTemplateFromBuilder(code, cfg.headline, cfg.sub, cfg.cta, body);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                      country === code
                        ? 'bg-black text-[#ADFF2F]'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cfg.flag} {cfg.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700">Automatic Campaign Preset</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {CAMPAIGN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPreset(p.id);
                    setSubject(p.subject);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    preset === p.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5">
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email Subject"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
            />
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Hero Headline"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
            />
            <input
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              placeholder="Hero Subtitle"
              className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
            />
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Custom message body..."
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold"
            />
          </div>

          {notice && <p className="text-xs font-bold text-emerald-600">{notice}</p>}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleCampaign(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-black px-4 text-xs font-extrabold text-[#ADFF2F] hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send Campaign ({targetSubscribers.length} users)
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void handleCampaign(false)}
              className="inline-flex h-10 items-center rounded-xl bg-slate-100 px-4 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
            >
              Save Draft
            </button>
          </div>
        </div>

        {/* Right: A4 Live Email Preview & Editable HTML/Tailwind Code */}
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black text-slate-900">2. A4 Live Email Preview &amp; Code</h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => syncTemplateFromBuilder(country, headline, subtext, ctaText, body)}
                className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
              >
                Load Advanced Sample
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('visual')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
                  previewTab === 'visual' ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Eye className="h-3 w-3" />
                A4 Preview
              </button>
              <button
                type="button"
                onClick={() => setPreviewTab('html')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
                  previewTab === 'html' ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Code2 className="h-3 w-3" />
                Edit Code
              </button>
            </div>
          </div>

          {previewTab === 'visual' ? (
            <div className="overflow-auto rounded-2xl border border-slate-200 bg-slate-100 p-4">
              <iframe
                title="A4 Email Preview"
                srcDoc={`<!DOCTYPE html><html><head><script src="https://cdn.tailwindcss.com"></script></head><body style="margin:0">${customHtml}</body></html>`}
                className="mx-auto block h-[820px] w-full max-w-[794px] rounded-xl bg-white shadow-lg"
              />
            </div>
          ) : (
            <textarea
              rows={24}
              value={customHtml}
              onChange={(e) => setCustomHtml(e.target.value)}
              placeholder="Paste or edit your complete HTML / Tailwind email template code here..."
              spellCheck={false}
              className="w-full rounded-2xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 outline-none"
            />
          )}
        </div>
      </div>

      {/* Marketing Opt-in vs All Subscribers */}
      <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-black text-slate-900">
              Audience ({targetSubscribers.length})
            </h2>
            <button
              type="button"
              onClick={() => setAudienceMode('opt_in')}
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                audienceMode === 'opt_in' ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Sparkles className="mr-1 inline h-3 w-3" />
              Marketing Opt-in Only
            </button>
            <button
              type="button"
              onClick={() => setAudienceMode('all')}
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                audienceMode === 'all' ? 'bg-black text-[#ADFF2F]' : 'bg-slate-100 text-slate-600'
              }`}
            >
              All Registered Users
            </button>
          </div>
          <div className="relative w-48">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search emails..."
              className="h-8 w-full rounded-full border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs font-semibold outline-none"
            />
          </div>
        </div>

        <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
          {targetSubscribers.map((sub) => (
            <div key={sub.id} className="flex items-center justify-between py-2 text-xs">
              <div>
                <p className="font-extrabold text-slate-900">{sub.email}</p>
                <p className="text-[10px] font-semibold text-slate-500">
                  {sub.name} · {sub.role}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                {sub.marketingOptIn === false ? 'Opted Out' : 'Marketing Opt-in'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Campaign History */}
      <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-sm font-black text-slate-900">
          Campaign History ({campaigns.length})
        </h2>
        {campaigns.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs"
          >
            <div>
              <p className="font-extrabold text-slate-900">{c.subject}</p>
              <p className="text-[10px] font-semibold text-slate-500">
                {c.status} · {c.sentCount} recipients
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                void fetch(`${env.VITE_API_BASE_URL}/admin/email-marketing/campaigns/${c.id}`, {
                  method: 'DELETE',
                }).then(loadAll)
              }
              className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
