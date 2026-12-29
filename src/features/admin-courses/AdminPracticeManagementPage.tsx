import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, Save, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { env } from '@/config/env';

interface CustomPracticeDrill {
  id: string;
  title: string;
  description: string;
  tag: string;
  targetRoute: string;
  xpReward: number;
  active: boolean;
}

interface PracticeCardConfig {
  visible: boolean;
  badge: string;
  title: string;
  description: string;
  ctaLabel: string;
}

interface PracticeQuestionItem {
  id: string;
  cardKey: 'heartCard' | 'srsCard';
  prompt: string;
  japaneseText?: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
}

interface PracticeConfigRecord {
  enabled: boolean;
  title: string;
  subtitle: string;
  enableHeartPractice: boolean;
  enableMistakesInbox: boolean;
  enableSrsReview: boolean;
  questionsPerHeart: number;
  gemsPerPractice: number;
  heartCard: PracticeCardConfig;
  srsCard: PracticeCardConfig;
  gemShopCard: PracticeCardConfig;
  customDrills: CustomPracticeDrill[];
  practiceQuestions: PracticeQuestionItem[];
  updatedAt?: string;
}

const DEFAULT_PRACTICE_CONFIG: PracticeConfigRecord = {
  enabled: true,
  title: 'Interactive Practice & Heart Refill',
  subtitle: 'Practice mistakes, review spaced-repetition cards, and earn hearts & gems.',
  enableHeartPractice: true,
  enableMistakesInbox: true,
  enableSrsReview: true,
  questionsPerHeart: 5,
  gemsPerPractice: 10,
  heartCard: {
    visible: true,
    badge: 'FREE +1 HEART',
    title: 'Practice to Earn +1 Heart',
    description: 'Fix questions from your Mistakes Inbox to restore +1 Heart!',
    ctaLabel: 'Start Heart Practice',
  },
  srsCard: {
    visible: true,
    badge: 'DUE FOR SRS REVIEW',
    title: 'Spaced Repetition (SRS) Session',
    description:
      'Advance missed questions across Box 1 → Box 2 → Box 3 until permanently Mastered. Includes Sentence Builder, Matching Pairs & Audio!',
    ctaLabel: 'Launch SRS Review',
  },
  gemShopCard: {
    visible: true,
    badge: 'GEMS AVAILABLE',
    title: 'Refill Hearts with Gems',
    description:
      'Instant +1 Heart (100 Gems), Full Refill (350 Gems), or 24-Hour Unlimited Hearts Shield.',
    ctaLabel: 'Open Gem Refill Shop',
  },
  customDrills: [],
  practiceQuestions: [],
};

export function AdminPracticeManagementPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<PracticeConfigRecord>(DEFAULT_PRACTICE_CONFIG);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: savedConfig, isFetched } = useQuery<PracticeConfigRecord>({
    queryKey: ['admin-practice-config'],
    queryFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/practice-config`, {
        cache: 'no-store',
      });
      if (!res.ok) return DEFAULT_PRACTICE_CONFIG;
      return (await res.json()) as PracticeConfigRecord;
    },
  });

  useEffect(() => {
    if (isFetched && savedConfig) {
      setForm({
        ...DEFAULT_PRACTICE_CONFIG,
        ...savedConfig,
        heartCard: { ...DEFAULT_PRACTICE_CONFIG.heartCard, ...(savedConfig.heartCard ?? {}) },
        srsCard: { ...DEFAULT_PRACTICE_CONFIG.srsCard, ...(savedConfig.srsCard ?? {}) },
        gemShopCard: { ...DEFAULT_PRACTICE_CONFIG.gemShopCard, ...(savedConfig.gemShopCard ?? {}) },
        customDrills: Array.isArray(savedConfig.customDrills) ? savedConfig.customDrills : [],
        practiceQuestions: Array.isArray(savedConfig.practiceQuestions)
          ? savedConfig.practiceQuestions
          : [],
      });
    }
  }, [isFetched, savedConfig]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${env.VITE_API_BASE_URL}/admin/practice-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('Could not save Practice section configuration.');
      return (await res.json()) as PracticeConfigRecord;
    },
    onSuccess: async (saved) => {
      setForm(saved);
      await queryClient.invalidateQueries({ queryKey: ['admin-practice-config'] });
      await queryClient.invalidateQueries({ queryKey: ['public-practice-config'] });
      setFeedback({
        type: 'success',
        text: 'Saved User Dashboard Practice section settings.',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message });
    },
  });

  const addCustomDrill = () => {
    setForm((prev) => ({
      ...prev,
      customDrills: [
        ...prev.customDrills,
        {
          id: `drill-${Date.now()}`,
          title: 'New Practice Drill',
          description: 'Focused practice set for students.',
          tag: 'Practice',
          targetRoute: '/courses',
          xpReward: 15,
          active: true,
        },
      ],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black">
            <Sparkles className="h-3.5 w-3.5" />
            User Dashboard • Practice Section Control
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">
            Practice Section Management
          </h1>
          <p className="text-xs text-slate-500">
            Manually control everything shown in the User Dashboard Practice section: title,
            modules, heart/gem rules, and custom practice drills.
          </p>
        </div>

        <Button
          type="button"
          disabled={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
          className="h-10 rounded-xl bg-black px-5 text-xs font-extrabold text-[#ADFF2F] hover:bg-neutral-800"
        >
          <Save className="mr-1.5 h-4 w-4" />
          {saveMutation.isPending ? 'Saving...' : 'Save Practice Settings'}
        </Button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-[#2E7D1B]'
              : 'bg-rose-50 text-rose-700'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
            1. Section Header &amp; Visibility
          </h2>
          <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
            />
            Practice Section Enabled
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Section Title
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
            />
          </label>
          <label className="block text-xs font-bold text-slate-700">
            Section Subtitle
            <textarea
              rows={2}
              value={form.subtitle}
              onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold"
            />
          </label>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
            2. Modules &amp; Reward Rules
          </h2>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
              <input
                type="checkbox"
                checked={form.enableHeartPractice}
                onChange={(e) =>
                  setForm((p) => ({ ...p, enableHeartPractice: e.target.checked }))
                }
              />
              Show Heart Refill Practice
            </label>
            <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
              <input
                type="checkbox"
                checked={form.enableMistakesInbox}
                onChange={(e) =>
                  setForm((p) => ({ ...p, enableMistakesInbox: e.target.checked }))
                }
              />
              Show Mistakes Inbox
            </label>
            <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
              <input
                type="checkbox"
                checked={form.enableSrsReview}
                onChange={(e) => setForm((p) => ({ ...p, enableSrsReview: e.target.checked }))}
              />
              Show Spaced-Repetition (SRS) Review
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="block text-xs font-bold text-slate-700">
              Questions per Heart
              <input
                type="number"
                min={1}
                value={form.questionsPerHeart}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    questionsPerHeart: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-black"
              />
            </label>
            <label className="block text-xs font-bold text-slate-700">
              Gems per Practice
              <input
                type="number"
                min={0}
                value={form.gemsPerPractice}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    gemsPerPractice: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-black"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
            3. Practice Hub Cards (Heart Practice · SRS Review · Gem Refill Shop)
          </h2>
          <p className="text-xs text-slate-500">
            Manually edit the badge, title, description, button text, and visibility of all 3
            main cards shown in the User Dashboard Practice section.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {(
            [
              { key: 'heartCard', heading: 'Card 1: Heart Practice' },
              { key: 'srsCard', heading: 'Card 2: SRS Review' },
              { key: 'gemShopCard', heading: 'Card 3: Gem Refill Shop' },
            ] as const
          ).map(({ key, heading }) => {
            const card = form[key] ?? DEFAULT_PRACTICE_CONFIG[key];
            const updateCard = (patch: Partial<PracticeCardConfig>) =>
              setForm((prev) => ({
                ...prev,
                [key]: { ...(prev[key] ?? DEFAULT_PRACTICE_CONFIG[key]), ...patch },
              }));
            return (
              <div
                key={key}
                className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900">{heading}</span>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={card.visible}
                        onChange={(e) => updateCard({ visible: e.target.checked })}
                      />
                      Visible
                    </label>
                    <button
                      type="button"
                      onClick={() => updateCard({ visible: !card.visible })}
                      title={card.visible ? 'Delete / Hide card' : 'Restore card'}
                      className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                        card.visible
                          ? 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {card.visible ? 'Delete' : 'Restore'}
                    </button>
                  </div>
                </div>
                <label className="block text-[11px] font-bold text-slate-600">
                  Badge Label
                  <input
                    value={card.badge}
                    onChange={(e) => updateCard({ badge: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900"
                  />
                </label>
                <label className="block text-[11px] font-bold text-slate-600">
                  Card Title
                  <input
                    value={card.title}
                    onChange={(e) => updateCard({ title: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900"
                  />
                </label>
                <label className="block text-[11px] font-bold text-slate-600">
                  Description
                  <textarea
                    rows={3}
                    value={card.description}
                    onChange={(e) => updateCard({ description: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-semibold text-slate-800"
                  />
                </label>
                <label className="block text-[11px] font-bold text-slate-600">
                  Button Text
                  <input
                    value={card.ctaLabel}
                    onChange={(e) => updateCard({ ctaLabel: e.target.value })}
                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              4. Custom Practice Drills ({form.customDrills.length})
            </h2>
            <p className="text-xs text-slate-500">
              Add custom practice cards that appear directly in the User Dashboard Practice section.
            </p>
          </div>
          <button
            type="button"
            onClick={addCustomDrill}
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Practice Drill
          </button>
        </div>

        {form.customDrills.length === 0 ? (
          <p className="text-xs text-slate-500">No custom practice drills added yet.</p>
        ) : (
          <div className="space-y-3">
            {form.customDrills.map((drill, idx) => (
              <div
                key={drill.id}
                className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5"
              >
                <input
                  value={drill.title}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customDrills: p.customDrills.map((d, i) =>
                        i === idx ? { ...d, title: e.target.value } : d,
                      ),
                    }))
                  }
                  placeholder="Drill title"
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                />
                <input
                  value={drill.description}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customDrills: p.customDrills.map((d, i) =>
                        i === idx ? { ...d, description: e.target.value } : d,
                      ),
                    }))
                  }
                  placeholder="Short description"
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                />
                <input
                  value={drill.tag}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customDrills: p.customDrills.map((d, i) =>
                        i === idx ? { ...d, tag: e.target.value } : d,
                      ),
                    }))
                  }
                  placeholder="Badge (e.g. Timed)"
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                />
                <input
                  value={drill.targetRoute}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      customDrills: p.customDrills.map((d, i) =>
                        i === idx ? { ...d, targetRoute: e.target.value } : d,
                      ),
                    }))
                  }
                  placeholder="Target route (e.g. /courses)"
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={drill.active}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          customDrills: p.customDrills.map((d, i) =>
                            i === idx ? { ...d, active: e.target.checked } : d,
                          ),
                        }))
                      }
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        customDrills: p.customDrills.filter((_, i) => i !== idx),
                      }))
                    }
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                    aria-label="Delete drill"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
              5. Practice Questions Manager ({form.practiceQuestions.length})
            </h2>
            <p className="text-xs text-slate-500">
              Add, edit, or remove questions shown when students click Heart Practice or SRS
              Review cards.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setForm((p) => ({
                ...p,
                practiceQuestions: [
                  ...p.practiceQuestions,
                  {
                    id: `pq-${Date.now()}`,
                    cardKey: 'heartCard',
                    prompt: 'What does ありがとう mean?',
                    japaneseText: 'ありがとう',
                    options: ['Thank you', 'Good morning', 'Goodbye', 'Excuse me'],
                    correctOptionIndex: 0,
                    explanation: 'ありがとう means Thank you.',
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-black px-3.5 py-2 text-xs font-extrabold text-[#ADFF2F]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Question
          </button>
        </div>

        {form.practiceQuestions.length === 0 ? (
          <p className="text-xs text-slate-500">
            No custom practice questions added yet. Click Add Question to create one.
          </p>
        ) : (
          <div className="space-y-3">
            {form.practiceQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-900">Q{idx + 1}</span>
                    <select
                      value={q.cardKey}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          practiceQuestions: p.practiceQuestions.map((item, i) =>
                            i === idx
                              ? { ...item, cardKey: e.target.value as 'heartCard' | 'srsCard' }
                              : item,
                          ),
                        }))
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                    >
                      <option value="heartCard">Heart Practice Card</option>
                      <option value="srsCard">SRS Review Card</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        practiceQuestions: p.practiceQuestions.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Question
                  </button>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={q.prompt}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        practiceQuestions: p.practiceQuestions.map((item, i) =>
                          i === idx ? { ...item, prompt: e.target.value } : item,
                        ),
                      }))
                    }
                    placeholder="Question prompt"
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
                  />
                  <input
                    value={q.japaneseText ?? ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        practiceQuestions: p.practiceQuestions.map((item, i) =>
                          i === idx ? { ...item, japaneseText: e.target.value } : item,
                        ),
                      }))
                    }
                    placeholder="Japanese text (optional)"
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                  />
                </div>

                <div className="grid gap-2 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((optIdx) => (
                    <div key={optIdx} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name={`pq-correct-${q.id}`}
                        checked={q.correctOptionIndex === optIdx}
                        onChange={() =>
                          setForm((p) => ({
                            ...p,
                            practiceQuestions: p.practiceQuestions.map((item, i) =>
                              i === idx ? { ...item, correctOptionIndex: optIdx } : item,
                            ),
                          }))
                        }
                      />
                      <input
                        value={q.options[optIdx] ?? ''}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            practiceQuestions: p.practiceQuestions.map((item, i) => {
                              if (i !== idx) return item;
                              const nextOpts = [...item.options];
                              nextOpts[optIdx] = e.target.value;
                              return { ...item, options: nextOpts };
                            }),
                          }))
                        }
                        placeholder={`Option ${optIdx + 1}`}
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
