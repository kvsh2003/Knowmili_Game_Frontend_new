import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Mic,
  MicOff,
  RotateCcw,
  Route,
  Save,
  Search,
  Trash2,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { GeminiIcon as Sparkles } from '@/components/ui/GeminiIcon';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';
import {
  evaluateSpokenParagraph,
  getSpeechRecognitionCtor,
  speakReadingPassage,
  type BrowserSpeechRecognition,
  type BrowserSpeechRecognitionEvent,
  type ReadingPracticeRecord,
} from '@/features/courses/readingPracticeShared';
import type { CountryRecord } from './AdminCountriesPage';

export type { ReadingPracticeRecord };

const COLOR_PRESETS = ['#0B5FFF', '#58CC02', '#000000', '#EA596F', '#F59E0B', '#FF7A00'] as const;

const LEVEL_LABELS = [
  'Foundation Reading 1',
  'Foundation Reading 2',
  'Beginner Paragraph',
  'Daily Conversation Reading',
  'SSW Workplace Paragraph',
] as const;

const COUNTRY_TTS_DEFAULTS: Record<string, string> = {
  JP: 'ja-JP',
  KR: 'ko-KR',
  DE: 'de-DE',
  AU: 'en-AU',
  UK: 'en-GB',
  CA: 'en-CA',
};

const SAMPLE_PARAGRAPHS = [
  {
    label: 'Self-Introduction (じこしょうかい)',
    countryCode: 'JP',
    levelLabel: 'Foundation Reading 1',
    title: 'Self-Introduction Paragraph (じこしょうかい)',
    passageText:
      'はじめまして。わたしは さくらです。にほんごを べんきょうしています。よろしく おねがいします。',
    phoneticGuide:
      'Hajimemashite. Watashi wa Sakura desu. Nihongo o benkyou shiteimasu. Yoroshiku onegaishimasu.',
    translationText:
      'Nice to meet you. I am Sakura. I am studying Japanese. Pleased to meet you.',
    acceptedVariants: '初めまして。私はさくらです。日本語を勉強しています。よろしくお願いします。',
    ttsLocale: 'ja-JP',
    passThreshold: 80,
    xpReward: 20,
  },
  {
    label: 'Morning Routine (あさの せいかつ)',
    countryCode: 'JP',
    levelLabel: 'Foundation Reading 2',
    title: 'My Morning Routine (あさの せいかつ)',
    passageText:
      'まいあさ ろくじに おきます。あさごはんを たべて、おちゃを のみます。でんしゃで がっこうへ いきます。',
    phoneticGuide:
      'Maiasa rokuji ni okimasu. Asagohan o tabete, ocha o nomimasu. Densha de gakkou e ikimasu.',
    translationText:
      'Every morning I wake up at 6 o’clock. I eat breakfast and drink green tea. I go to school by train.',
    acceptedVariants: '毎朝6時に起きます。朝ごはんを食べて、お茶を飲みます。電車で学校へ行きます。',
    ttsLocale: 'ja-JP',
    passThreshold: 80,
    xpReward: 25,
  },
  {
    label: 'Workplace Greeting (しょくばの あいさつ)',
    countryCode: 'JP',
    levelLabel: 'SSW Workplace Paragraph',
    title: 'Workplace Shift Greeting (しょくばの あいさつ)',
    passageText:
      'おはようございます。きょうも あんぜんに しごとを がんばります。よろしく おねがいします。',
    phoneticGuide:
      'Ohayou gozaimasu. Kyou mo anzen ni shigoto o ganbarimasu. Yoroshiku onegaishimasu.',
    translationText:
      'Good morning. Today too I will work safely and do my best. Thank you for your support.',
    acceptedVariants: 'おはようございます。今日も安全に仕事を頑張ります。よろしくお願いします。',
    ttsLocale: 'ja-JP',
    passThreshold: 80,
    xpReward: 25,
  },
] as const;

const EMPTY_FORM = {
  countryCode: 'JP',
  levelLabel: 'Foundation Reading 1',
  title: '',
  passageText: '',
  phoneticGuide: '',
  translationText: '',
  acceptedVariantsText: '',
  ttsLocale: 'ja-JP',
  accentColor: '#0B5FFF',
  xpReward: 20,
  passThreshold: 80,
  displayOrder: 1,
  status: 'PUBLISHED',
};

export function AdminReadingPracticePage() {
  const queryClient = useQueryClient();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Live Admin Voice Test State
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const keepListeningRef = useRef(false);
  const accumulatedFinalRef = useRef('');
  const [isTestingMic, setIsTestingMic] = useState(false);
  const [testTranscript, setTestTranscript] = useState('');
  const [testResult, setTestResult] = useState<{
    status: 'idle' | 'correct' | 'retry';
    accuracy: number;
    message: string;
  }>({ status: 'idle', accuracy: 0, message: '' });

  useEffect(() => {
    return () => {
      keepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const { data: countries = [] } = useQuery<CountryRecord[]>({
    queryKey: ['admin-countries'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/countries`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load countries');
      return (await res.json()) as CountryRecord[];
    },
  });

  const { data: items = [], isLoading } = useQuery<ReadingPracticeRecord[]>({
    queryKey: ['admin-foundation-reading'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/reading-practice`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load reading practice sessions');
      return (await res.json()) as ReadingPracticeRecord[];
    },
  });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-foundation-reading'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog-foundation-reading'] }),
    ]);
  };

  const stopLiveVoiceTest = (evaluateAfterStop = true) => {
    keepListeningRef.current = false;
    setIsTestingMic(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (evaluateAfterStop && testTranscript.trim() && form.passageText.trim()) {
      const variants = form.acceptedVariantsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = evaluateSpokenParagraph({
        spokenText: testTranscript,
        passageText: form.passageText,
        phoneticGuide: form.phoneticGuide,
        acceptedVariants: variants,
        passThreshold: form.passThreshold,
      });
      setTestResult({
        status: res.isCorrect ? 'correct' : 'retry',
        accuracy: res.accuracy,
        message: res.isCorrect
          ? `Correct! Paragraph matched (${res.accuracy}% accuracy).`
          : `Detected ${res.accuracy}% match (target ${res.threshold}%). Read the full paragraph clearly and try again.`,
      });
    }
  };

  const startLiveVoiceTest = () => {
    if (!form.passageText.trim()) {
      setTestResult({
        status: 'retry',
        accuracy: 0,
        message: 'Enter a paragraph on the left first to test voice detection.',
      });
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setTestResult({
        status: 'retry',
        accuracy: 0,
        message: 'Browser Web Speech Recognition is unavailable. Open in Chrome or Edge to test mic.',
      });
      return;
    }

    if (isTestingMic) {
      stopLiveVoiceTest(true);
      return;
    }

    accumulatedFinalRef.current = '';
    setTestTranscript('');
    setTestResult({ status: 'idle', accuracy: 0, message: '' });
    keepListeningRef.current = true;
    setIsTestingMic(true);

    const variants = form.acceptedVariantsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const recognition = new Ctor();
      recognitionRef.current = recognition;
      recognition.lang = form.ttsLocale || 'ja-JP';
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let finalPart = '';
        let interimPart = '';
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res?.[0]?.transcript ?? '';
          if (!text) continue;
          if (res?.isFinal) {
            finalPart += text;
          } else {
            interimPart += text;
          }
        }
        const combined = `${finalPart}${interimPart}`.trim();
        accumulatedFinalRef.current = combined;
        setTestTranscript(combined);

        const check = evaluateSpokenParagraph({
          spokenText: combined,
          passageText: form.passageText,
          phoneticGuide: form.phoneticGuide,
          acceptedVariants: variants,
          passThreshold: form.passThreshold,
        });
        if (check.isCorrect) {
          keepListeningRef.current = false;
          setIsTestingMic(false);
          setTestResult({
            status: 'correct',
            accuracy: check.accuracy,
            message: `Correct! Paragraph read accurately (${check.accuracy}% match).`,
          });
          try {
            recognition.stop();
          } catch {
            // ignore
          }
        }
      };

      recognition.onerror = () => {
        keepListeningRef.current = false;
        setIsTestingMic(false);
      };

      recognition.onend = () => {
        setIsTestingMic(false);
        keepListeningRef.current = false;
        const spoken = accumulatedFinalRef.current.trim();
        if (spoken) {
          const check = evaluateSpokenParagraph({
            spokenText: spoken,
            passageText: form.passageText,
            phoneticGuide: form.phoneticGuide,
            acceptedVariants: variants,
            passThreshold: form.passThreshold,
          });
          setTestResult({
            status: check.isCorrect ? 'correct' : 'retry',
            accuracy: check.accuracy,
            message: check.isCorrect
              ? `Correct! Paragraph read accurately (${check.accuracy}% match).`
              : `Detected ${check.accuracy}% match (needs ${check.threshold}%). Read the entire paragraph clearly.`,
          });
        }
      };

      recognition.start();
    } catch {
      keepListeningRef.current = false;
      setIsTestingMic(false);
    }
  };

  const applySample = (sample: (typeof SAMPLE_PARAGRAPHS)[number]) => {
    setForm((prev) => ({
      ...prev,
      countryCode: sample.countryCode,
      levelLabel: sample.levelLabel,
      title: sample.title,
      passageText: sample.passageText,
      phoneticGuide: sample.phoneticGuide,
      translationText: sample.translationText,
      acceptedVariantsText: sample.acceptedVariants,
      ttsLocale: sample.ttsLocale,
      passThreshold: sample.passThreshold,
      xpReward: sample.xpReward,
    }));
    setTestTranscript('');
    setTestResult({ status: 'idle', accuracy: 0, message: '' });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!form.title.trim()) {
        throw new Error('Please enter a Reading Practice session title.');
      }
      if (!form.passageText.trim()) {
        throw new Error('Please enter the paragraph for the student to read aloud.');
      }

      const acceptedVariants = form.acceptedVariantsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/reading-practice`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          countryCode: form.countryCode,
          levelLabel: form.levelLabel,
          title: form.title.trim(),
          passageText: form.passageText.trim(),
          phoneticGuide: form.phoneticGuide.trim(),
          translationText: form.translationText.trim(),
          ttsLocale: form.ttsLocale.trim() || 'ja-JP',
          accentColor: form.accentColor,
          xpReward: form.xpReward,
          passThreshold: form.passThreshold,
          acceptedVariants,
          displayOrder: form.displayOrder,
          status: form.status,
          vocabulary: [],
          questions: [],
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || 'Failed to save Voice Reading Practice session');
      }
      return (await res.json()) as ReadingPracticeRecord;
    },
    onSuccess: async (saved) => {
      await invalidate();
      setFeedback({
        type: 'success',
        text: editingId
          ? `Updated Voice Reading Session "${saved.title}".`
          : `Created Voice Reading Session "${saved.title}"! You can now add it as a Path Node in Create Learning Path.`,
      });
      setEditingId(null);
      setForm({ ...EMPTY_FORM, displayOrder: items.length + 1 });
      setTestTranscript('');
      setTestResult({ status: 'idle', accuracy: 0, message: '' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (record: ReadingPracticeRecord) => {
      const nextStatus = record.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/reading-practice`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: record.id,
          countryCode: record.countryCode,
          levelLabel: record.levelLabel,
          title: record.title,
          passageText: record.passageText,
          phoneticGuide: record.phoneticGuide ?? '',
          translationText: record.translationText ?? '',
          ttsLocale: record.ttsLocale || 'ja-JP',
          accentColor: record.accentColor || '#0B5FFF',
          xpReward: record.xpReward || 20,
          passThreshold: record.passThreshold ?? 80,
          acceptedVariants: record.acceptedVariants ?? [],
          displayOrder: record.displayOrder || 1,
          status: nextStatus,
          vocabulary: [],
          questions: [],
        }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      return res.json();
    },
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/foundation/reading-practice/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete Reading Practice session');
      return res.json();
    },
    onSuccess: async () => {
      await invalidate();
      setFeedback({ type: 'success', text: 'Voice Reading Practice session deleted.' });
    },
  });

  const startEdit = (record: ReadingPracticeRecord) => {
    stopLiveVoiceTest(false);
    setEditingId(record.id);
    setForm({
      countryCode: record.countryCode || 'JP',
      levelLabel: record.levelLabel || 'Foundation Reading 1',
      title: record.title,
      passageText: record.passageText,
      phoneticGuide: record.phoneticGuide ?? '',
      translationText: record.translationText ?? '',
      acceptedVariantsText: (record.acceptedVariants ?? []).join('\n'),
      ttsLocale: record.ttsLocale || 'ja-JP',
      accentColor: record.accentColor || '#0B5FFF',
      xpReward: record.xpReward || 20,
      passThreshold: record.passThreshold ?? 80,
      displayOrder: record.displayOrder || 1,
      status: record.status || 'PUBLISHED',
    });
    setTestTranscript('');
    setTestResult({ status: 'idle', accuracy: 0, message: '' });
    setFeedback(null);
  };

  const resetForm = () => {
    stopLiveVoiceTest(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, displayOrder: items.length + 1 });
    setTestTranscript('');
    setTestResult({ status: 'idle', accuracy: 0, message: '' });
    setFeedback(null);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCountry = countryFilter === 'ALL' || item.countryCode === countryFilter;
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.passageText.toLowerCase().includes(q) ||
        item.levelLabel.toLowerCase().includes(q);
      return matchesCountry && matchesStatus && matchesQuery;
    });
  }, [countryFilter, items, search, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold tracking-wide text-[#000000] uppercase">
            <Mic className="h-3.5 w-3.5" />
            Course Management • Foundation Level Management
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
            Voice Paragraph Reading Practice
          </h1>
          <p className="text-xs text-slate-500">
            Create paragraphs for students to read aloud with live voice detection. Attach any
            reading session as a Path Node step in <strong>Create Learning Path</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-slate-700">
            Paragraph Sessions: {items.length}
          </span>
          <span className="rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-[#000000]">
            Published: {items.filter((i) => i.status === 'PUBLISHED').length}
          </span>
          <Link
            to="/admin/create-learning-path"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#000000] px-3.5 py-1.5 text-xs font-extrabold text-[#ADFF2F] transition hover:bg-neutral-800"
          >
            <Route className="h-3.5 w-3.5" />
            <span>Add Reading Node to Learning Path</span>
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Placement Info + Quick Sample Paragraphs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-md shadow-black/5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-700">
            <Wand2 className="h-3.5 w-3.5 text-[#000000]" />
            Quick Paragraph Templates:
          </span>
          {SAMPLE_PARAGRAPHS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => applySample(sample)}
              className="rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-xs font-bold text-[#000000] transition hover:bg-[#ADFF2F]"
            >
              + {sample.label}
            </button>
          ))}
        </div>

        <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">
          Shown via Learning Guide Path Nodes only (hidden from Course Category cards)
        </span>
      </div>

      {/* Builder Left + Live Voice Reading Simulator Right */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: Paragraph & Voice Settings Form */}
        <div className="space-y-4 rounded-2xl bg-white p-6 shadow-md shadow-black/5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              {editingId
                ? 'Edit Voice Reading Paragraph Session'
                : 'Create Voice Reading Paragraph Session'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Country *
              </label>
              <select
                value={form.countryCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setForm({
                    ...form,
                    countryCode: code,
                    ttsLocale: COUNTRY_TTS_DEFAULTS[code] ?? form.ttsLocale,
                  });
                }}
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
              >
                {countries.length > 0 ? (
                  countries.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flagEmoji ? `${c.flagEmoji} ` : ''}
                      {c.name} ({c.code})
                    </option>
                  ))
                ) : (
                  <>
                    <option value="JP">Japan (JP)</option>
                    <option value="KR">South Korea (KR)</option>
                    <option value="DE">Germany (DE)</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Stage / Level Label
              </label>
              <input
                list="reading-level-labels"
                value={form.levelLabel}
                onChange={(e) => setForm({ ...form, levelLabel: e.target.value })}
                placeholder="e.g. Foundation Reading 1"
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
              />
              <datalist id="reading-level-labels">
                {LEVEL_LABELS.map((lbl) => (
                  <option key={lbl} value={lbl} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Voice / Speech Locale
              </label>
              <input
                value={form.ttsLocale}
                onChange={(e) => setForm({ ...form, ttsLocale: e.target.value })}
                placeholder="ja-JP"
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Reading Session Title *
              </label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Self-Introduction Paragraph (じこしょうかい)"
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-semibold"
              >
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="DRAFT">DRAFT</option>
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-[11px] font-bold text-slate-600 uppercase">
                Paragraph to Read Aloud *
              </label>
              {form.passageText.trim() && (
                <button
                  type="button"
                  onClick={() => speakReadingPassage(form.passageText, form.ttsLocale)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F6FDE8] px-2.5 py-1 text-[11px] font-bold text-black hover:bg-[#ADFF2F]"
                >
                  <Volume2 className="h-3 w-3" />
                  Listen Sample Audio
                </button>
              )}
            </div>
            <textarea
              rows={4}
              value={form.passageText}
              onChange={(e) => setForm({ ...form, passageText: e.target.value })}
              placeholder="Enter the exact paragraph the student will look at and read aloud (e.g. はじめまして。わたしは さくらです。にほんごを べんきょうしています。)"
              className="w-full rounded-2xl bg-slate-50 p-3.5 text-sm font-semibold leading-relaxed text-[#11183C]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Reading Helper / Romaji / Furigana (Optional)
              </label>
              <textarea
                rows={2}
                value={form.phoneticGuide}
                onChange={(e) => setForm({ ...form, phoneticGuide: e.target.value })}
                placeholder="Optional pronunciation helper shown when toggled..."
                className="w-full rounded-xl bg-slate-50 p-3 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Translation / Meaning (Optional)
              </label>
              <textarea
                rows={2}
                value={form.translationText}
                onChange={(e) => setForm({ ...form, translationText: e.target.value })}
                placeholder="Optional meaning note (English / Sinhala)..."
                className="w-full rounded-xl bg-slate-50 p-3 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
              Alternative Accepted Voice Transcripts / Kanji Version (Optional — 1 per line)
            </label>
            <textarea
              rows={2}
              value={form.acceptedVariantsText}
              onChange={(e) => setForm({ ...form, acceptedVariantsText: e.target.value })}
              placeholder="Common Japanese Kanji/Kana equivalents are matched automatically. Optionally paste a Kanji version here..."
              className="w-full rounded-xl bg-slate-50 p-2.5 text-xs"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Required Voice Match %
              </label>
              <input
                type="number"
                min={50}
                max={100}
                value={form.passThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    passThreshold: Math.min(100, Math.max(50, Number(e.target.value) || 80)),
                  })
                }
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                XP Reward
              </label>
              <input
                type="number"
                min={5}
                value={form.xpReward}
                onChange={(e) =>
                  setForm({ ...form, xpReward: Math.max(5, Number(e.target.value) || 20) })
                }
                className="h-10 w-full rounded-xl bg-slate-50 px-3 text-xs font-extrabold"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600 uppercase">
                Theme Color
              </label>
              <div className="mt-2 flex items-center gap-1.5">
                {COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setForm({ ...form, accentColor: hex })}
                    className={`h-6 w-6 rounded-full transition ${
                      form.accentColor === hex ? 'scale-110 ring-2 ring-slate-900' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            {editingId && (
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="h-10 rounded-xl text-xs font-bold"
              >
                Cancel
              </Button>
            )}
            <Button
              type="button"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="h-10 rounded-xl bg-[#000000] px-6 text-xs font-bold text-white hover:bg-[#6844BF]"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saveMutation.isPending
                ? 'Saving...'
                : editingId
                  ? 'Update Voice Reading Session'
                  : 'Save Voice Reading Session'}
            </Button>
          </div>
        </div>

        {/* RIGHT: Live Student Paragraph & Voice Detection Tester */}
        <div className="space-y-4 rounded-3xl bg-gradient-to-b from-[#F6FDE8] to-white p-6 shadow-md shadow-black/5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#000000]">
              <Sparkles className="h-3.5 w-3.5" />
              Live Student Voice Reading Preview
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-600 shadow-2xs">
              Pass: {form.passThreshold}%+ • +{form.xpReward} XP
            </span>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200/85 bg-white shadow-sm">
            <div className="h-1.5 w-full" style={{ backgroundColor: form.accentColor }} />
            <div className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                    style={{
                      backgroundColor: `${form.accentColor}18`,
                      color: form.accentColor,
                    }}
                  >
                    {form.levelLabel || 'Foundation Reading'}
                  </span>
                  <h3 className="mt-1.5 text-base font-extrabold text-[#11183C]">
                    {form.title || 'Reading Paragraph Title'}
                  </h3>
                </div>

                <button
                  type="button"
                  disabled={!form.passageText.trim()}
                  onClick={() => speakReadingPassage(form.passageText, form.ttsLocale)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#F6FDE8] px-3 py-1.5 text-xs font-extrabold text-black transition hover:bg-[#ADFF2F] disabled:opacity-40"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Listen
                </button>
              </div>

              {/* Target Paragraph Card */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Read This Paragraph Aloud
                </p>
                <p className="mt-2 whitespace-pre-line text-lg font-extrabold leading-loose text-[#11183C]">
                  {form.passageText ||
                    'はじめまして。わたしは さくらです。にほんごを べんきょうしています。'}
                </p>

                {form.phoneticGuide && (
                  <p className="mt-2.5 border-t border-slate-200/70 pt-2 text-xs font-semibold text-[#0B5FFF]">
                    {form.phoneticGuide}
                  </p>
                )}
                {form.translationText && (
                  <p className="mt-1 text-xs text-slate-500">{form.translationText}</p>
                )}
              </div>

              {/* Live Mic Test Controls */}
              <div className="space-y-3 rounded-2xl bg-slate-50 p-4 text-center">
                <button
                  type="button"
                  onClick={startLiveVoiceTest}
                  className={`mx-auto inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold text-white shadow-md transition ${
                    isTestingMic ? 'animate-pulse bg-rose-600' : 'hover:brightness-105'
                  }`}
                  style={!isTestingMic ? { backgroundColor: form.accentColor } : undefined}
                >
                  {isTestingMic ? (
                    <>
                      <MicOff className="h-4 w-4" />
                      Stop &amp; Check Voice
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      Test Reading Aloud (Mic)
                    </>
                  )}
                </button>

                {isTestingMic && (
                  <p className="text-[11px] font-bold text-rose-600">
                    Listening ({form.ttsLocale})... Read the paragraph aloud clearly.
                  </p>
                )}

                {testTranscript && (
                  <div className="rounded-xl bg-white p-3 text-left text-xs shadow-2xs">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400">
                      Detected Voice:
                    </span>
                    <p className="mt-0.5 font-bold text-[#11183C]">{testTranscript}</p>
                  </div>
                )}

                {testResult.status !== 'idle' && (
                  <div
                    className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-extrabold ${
                      testResult.status === 'correct'
                        ? 'bg-emerald-100 text-[#2E7D1B]'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    <span>{testResult.message}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTestTranscript('');
                        setTestResult({ status: 'idle', accuracy: 0, message: '' });
                      }}
                      title="Reset test"
                      className="shrink-0 rounded-lg bg-white/70 p-1"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-xs text-slate-600 space-y-2">
            <p className="font-extrabold text-[#11183C]">
              How Students Access This Reading Session:
            </p>
            <p className="leading-relaxed">
              This reading session is hidden from Course Category pages. Open{' '}
              <Link
                to="/admin/create-learning-path"
                className="font-extrabold text-[#0B5FFF] underline"
              >
                Create Learning Path
              </Link>
              , set Node Type to <strong>Reading Practice (Voice)</strong>, select this paragraph,
              and place the node at any step in the path!
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 shadow-md shadow-black/5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search voice reading paragraphs by title, level, or text..."
            className="h-9 w-full rounded-xl bg-slate-50 pr-3 pl-9 text-xs"
          />
        </div>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="h-9 rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Countries</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PUBLISHED' | 'DRAFT')}
          className="h-9 rounded-xl bg-slate-50 px-3 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="DRAFT">DRAFT</option>
        </select>
      </div>

      {/* Saved Voice Reading Sessions List */}
      {isLoading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-xs text-slate-500">
          Loading voice reading practice sessions...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-xs text-slate-500">
          No Voice Reading Practice sessions found. Create your first paragraph above or load a
          sample template.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((record) => (
            <div
              key={record.id}
              className="flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm"
            >
              <div
                className="h-1.5 w-full"
                style={{ backgroundColor: record.accentColor || '#0B5FFF' }}
              />
              <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold text-[#ADFF2F]">
                        {record.countryCode}
                      </span>
                      <span className="rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#11183C]">
                        {record.levelLabel}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                          record.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-[#2E7D1B]'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {record.status}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => speakReadingPassage(record.passageText, record.ttsLocale)}
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-[#ADFF2F] hover:text-black"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Listen
                    </button>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-[#11183C]">{record.title}</h3>
                    <p className="mt-2 line-clamp-3 rounded-2xl bg-slate-50 p-3 text-sm font-bold leading-relaxed text-[#11183C]">
                      {record.passageText}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">
                      <BookOpen className="h-3 w-3" />
                      Match {record.passThreshold ?? 80}%+
                    </span>
                    <span className="rounded-lg bg-[#F6FDE8] px-2 py-0.5 font-extrabold text-[#11183C]">
                      +{record.xpReward} XP
                    </span>
                    <Link
                      to={`/foundation/reading/${record.id}`}
                      className="inline-flex items-center gap-1 font-extrabold text-[#0B5FFF] hover:underline"
                    >
                      <span>Preview</span>
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => toggleStatusMutation.mutate(record)}
                      className="h-8 rounded-lg text-xs font-bold"
                    >
                      {record.status === 'PUBLISHED' ? 'Move to Draft' : 'Publish'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(record)}
                      className="h-8 rounded-lg text-xs font-bold"
                    >
                      <Edit3 className="mr-1 h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => deleteMutation.mutate(record.id)}
                      className="h-8 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
