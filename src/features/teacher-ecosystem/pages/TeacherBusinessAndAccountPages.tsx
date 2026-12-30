import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Flag,
  HelpCircle,
  Lock,
  MessageSquare,
  Monitor,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { ecoDownloadFile, ecoFetch } from '../api/ecosystemClient';
import {
  BarTrendChart,
  ConfirmDialog,
  EmptyStateCard,
  ModalShell,
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

// ============================================================================
// 23. EARNINGS, TRANSACTIONS & WITHDRAWALS
// ============================================================================

export function TeacherFinancePage({
  section = 'earnings',
}: {
  section?: 'earnings' | 'transactions' | 'withdrawals';
}) {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState(5000);
  const [payoutNote, setPayoutNote] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-finance'],
    queryFn: () =>
      ecoFetch<{
        currency: 'JPY' | 'USD';
        commissionRatePercent: number;
        minWithdrawalJpy: number;
        minWithdrawalUsd: number;
        sandboxMode: boolean;
        summary: {
          grossEarnings: number;
          platformCommission: number;
          netEarnings: number;
          pendingBalance: number;
          availableBalance: number;
          completedPayouts: number;
          refundDeductions: number;
          monthlyEarnings: number;
        };
        earningsByCourse: Array<{
          courseId: string;
          courseTitle: string;
          net: number;
          gross: number;
          count: number;
        }>;
        earningsByStudent: Array<{
          studentId: string;
          studentName: string;
          net: number;
          gross: number;
          count: number;
        }>;
        monthlyChart: Array<{ month: string; gross: number; net: number; commission: number }>;
        transactions: Array<{
          id: string;
          transactionRef: string;
          receiptNumber: string;
          studentName: string;
          courseTitle: string;
          paymentKind: string;
          currency: string;
          grossAmount: number;
          commissionRatePercent: number;
          commissionAmount: number;
          netTeacherAmount: number;
          status: string;
          paidAt: string | null;
        }>;
        payouts: Array<{
          id: string;
          payoutRef: string;
          amount: number;
          currency: string;
          status: string;
          adminNote: string;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/teacher/finance'),
  });

  const payoutMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/finance/payouts', {
        method: 'POST',
        body: JSON.stringify({
          amount: payoutAmount,
          currency: data?.currency ?? 'JPY',
          note: payoutNote,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-finance'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      pushToast({ title: 'Withdrawal request submitted', tone: 'success' });
      setPayoutOpen(false);
    },
    onError: (err: Error) => {
      pushToast({ title: 'Withdrawal request declined', description: err.message, tone: 'error' });
    },
  });

  if (isLoading || !data) {
    return <div className="ts-tactile-card h-64 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />;
  }

  const cur = data.currency;
  const s = data.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black capitalize">{section} & Financial Ledger</h1>
            {data.sandboxMode && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                SANDBOX MODE
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Current Platform Commission: {data.commissionRatePercent}% (configurable by platform
            operations). Verified via signed server-side webhooks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              void ecoDownloadFile(
                '/teacher-ecosystem/teacher/finance/statement.csv',
                'knowmili-teacher-earnings-statement.csv',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-extrabold dark:border-slate-700 dark:bg-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Download Statement
          </button>
          <button
            type="button"
            onClick={() => setPayoutOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] dark:bg-[#ADFF2F] dark:text-black"
          >
            <Wallet className="h-4 w-4" />
            Request Withdrawal
          </button>
        </div>
      </div>

      {/* 7 Financial KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {[
          { label: 'Gross Payments', val: formatMoney(s.grossEarnings, cur) },
          { label: 'Platform Commission', val: formatMoney(s.platformCommission, cur) },
          { label: 'Net Earnings', val: formatMoney(s.netEarnings, cur) },
          { label: 'Pending Balance', val: formatMoney(s.pendingBalance, cur) },
          {
            label: 'Available Balance',
            val: formatMoney(s.availableBalance, cur),
            highlight: true,
          },
          { label: 'Completed Payouts', val: formatMoney(s.completedPayouts, cur) },
          { label: 'Refund Deductions', val: formatMoney(s.refundDeductions, cur) },
        ].map((item) => (
          <div
            key={item.label}
            className={`rounded-2xl border p-4 ${
              item.highlight
                ? 'border-lime-300 bg-[#F6FDE8] dark:border-emerald-800 dark:bg-emerald-950/30'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            <span className="text-[10px] font-bold text-slate-500">{item.label}</span>
            <p className="mt-1.5 text-lg font-black">{item.val}</p>
          </div>
        ))}
      </div>

      {section === 'earnings' && (
        <>
          <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Monthly Net Revenue Chart</h2>
            <BarTrendChart
              data={data.monthlyChart.map((m) => ({ label: m.month, value: m.net }))}
              unitPrefix={cur === 'USD' ? '$' : '¥'}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Earnings by Course</h2>
              {data.earningsByCourse.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">No course earnings recorded yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {data.earningsByCourse.map((c) => (
                    <div
                      key={c.courseId}
                      className="flex items-center justify-between rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-800"
                    >
                      <span className="font-bold">
                        {c.courseTitle} ({c.count})
                      </span>
                      <span className="font-black text-emerald-700">
                        {formatMoney(c.net, cur)} net
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Earnings by Student</h2>
              {data.earningsByStudent.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">No student payments recorded yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {data.earningsByStudent.map((st) => (
                    <div
                      key={st.studentId}
                      className="flex items-center justify-between rounded-2xl bg-slate-50 p-3 text-xs dark:bg-slate-800"
                    >
                      <span className="font-bold">
                        {st.studentName} ({st.count})
                      </span>
                      <span className="font-black text-emerald-700">
                        {formatMoney(st.net, cur)} net
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {(section === 'transactions' || section === 'earnings') && (
        <div className="ts-tactile-card overflow-x-auto rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="text-sm font-extrabold">Verified Transaction History</h2>
          </div>
          {data.transactions.length === 0 ? (
            <p className="p-6 text-xs text-slate-400">No transactions recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-extrabold text-slate-500 uppercase dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3">Receipt</th>
                  <th className="px-4 py-3">Student & Course</th>
                  <th className="px-4 py-3">Gross</th>
                  <th className="px-4 py-3">Commission</th>
                  <th className="px-4 py-3">Net Teacher</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono text-[11px]">{t.receiptNumber}</td>
                    <td className="px-4 py-3">
                      <span className="font-bold">{t.studentName}</span>
                      <span className="block text-[11px] text-slate-400">{t.courseTitle}</span>
                    </td>
                    <td className="px-4 py-3">{formatMoney(t.grossAmount, t.currency)}</td>
                    <td className="px-4 py-3 text-slate-500">
                      -{formatMoney(t.commissionAmount, t.currency)} ({t.commissionRatePercent}%)
                    </td>
                    <td className="px-4 py-3 font-black text-emerald-700">
                      {formatMoney(t.netTeacherAmount, t.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {(section === 'withdrawals' || section === 'earnings') && (
        <div className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold">Withdrawal & Payout History</h2>
          {data.payouts.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No withdrawal requests submitted yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.payouts.map((po) => (
                <div
                  key={po.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-3.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <span className="font-extrabold">{po.payoutRef}</span>
                    <p className="text-[11px] text-slate-400">
                      Requested {new Date(po.createdAt).toLocaleDateString()}
                      {po.adminNote ? ` • Note: ${po.adminNote}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-black">
                      {formatMoney(po.amount, po.currency)}
                    </span>
                    <StatusBadge status={po.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ModalShell
        open={payoutOpen}
        title="Request Balance Withdrawal"
        onClose={() => setPayoutOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="rounded-2xl bg-[#F6FDE8] p-3 text-xs font-bold text-[#2E7D1B]">
            Available Balance: {formatMoney(s.availableBalance, cur)} (Minimum:{' '}
            {formatMoney(cur === 'USD' ? data.minWithdrawalUsd : data.minWithdrawalJpy, cur)})
          </p>
          <label className="block text-xs font-bold">
            Withdrawal Amount ({cur})
            <input
              type="number"
              min={1}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Note (Optional)
            <input
              value={payoutNote}
              onChange={(e) => setPayoutNote(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={payoutMutation.isPending}
              onClick={() => payoutMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Submit Withdrawal
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 24. TEACHER REVIEWS & RATINGS (/teacher/reviews)
// ============================================================================

export function TeacherReviewsPage() {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [replyModal, setReplyModal] = useState<{ id: string; studentName: string } | null>(null);
  const [replyText, setReplyText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['eco-teacher-reviews'],
    queryFn: () =>
      ecoFetch<{
        reviews: Array<{
          id: string;
          studentName: string;
          courseTitle: string;
          overallRating: number;
          teachingQualityRating: number;
          communicationRating: number;
          organizationRating: number;
          comment: string;
          teacherResponse: string;
          createdAt: string;
        }>;
      }>('/teacher-ecosystem/teacher/reviews'),
  });

  const respondMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/teacher-ecosystem/teacher/reviews/${replyModal?.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ response: replyText }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-reviews'] });
      pushToast({ title: 'Response published on review', tone: 'success' });
      setReplyModal(null);
      setReplyText('');
    },
  });

  const reportReviewMutation = useMutation({
    mutationFn: (reviewId: string) =>
      ecoFetch('/teacher-ecosystem/safety/report', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'REVIEW',
          targetId: reviewId,
          reason: 'Flagged by teacher for moderation review',
        }),
      }),
    onSuccess: () => {
      pushToast({ title: 'Review flagged for administrator moderation', tone: 'info' });
    },
  });

  const reviews = data?.reviews ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black">Verified Student Reviews</h1>
        <p className="text-xs text-slate-500">
          Only students with verified teaching contracts can submit reviews.
        </p>
      </div>

      {isLoading ? (
        <div className="ts-tactile-card h-48 animate-pulse rounded-3xl bg-white dark:bg-slate-900" />
      ) : reviews.length === 0 ? (
        <EmptyStateCard
          title="No verified student reviews yet"
          description="Reviews from your active and completed course students appear here and on your public profile."
        />
      ) : (
        <div className="space-y-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="ts-tactile-card rounded-3xl border border-slate-200 bg-white p-6 text-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-extrabold">{rev.studentName}</span>
                  <span className="ml-2 rounded-full bg-[#F6FDE8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#2E7D1B]">
                    {rev.courseTitle} • Verified Engagement
                  </span>
                </div>
                <div className="flex items-center gap-1 font-black text-amber-500">
                  <Star className="h-4 w-4 fill-amber-400" />
                  {rev.overallRating}.0
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
                <span>Teaching Quality: {rev.teachingQualityRating}/5</span>
                <span>Communication: {rev.communicationRating}/5</span>
                <span>Organization: {rev.organizationRating}/5</span>
              </div>
              <p className="mt-3 text-slate-700 dark:text-slate-200">{rev.comment}</p>

              {rev.teacherResponse ? (
                <div className="mt-3 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
                  <span className="font-extrabold text-emerald-700">Your Response: </span>
                  {rev.teacherResponse}
                </div>
              ) : (
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReplyModal({ id: rev.id, studentName: rev.studentName })}
                    className="inline-flex items-center gap-1 rounded-full bg-black px-4 py-1.5 font-extrabold text-[#ADFF2F]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => reportReviewMutation.mutate(rev.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 font-bold text-slate-500"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ModalShell
        open={Boolean(replyModal)}
        title={`Respond to ${replyModal?.studentName ?? ''}`}
        onClose={() => setReplyModal(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Thank the student for their review..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex justify-end">
            <button
              type="button"
              disabled={replyText.trim().length < 3 || respondMutation.isPending}
              onClick={() => respondMutation.mutate()}
              className="rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Publish Reply
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

// ============================================================================
// 25. PROFILE, AVAILABILITY, VERIFICATION, SETTINGS & HELP
// ============================================================================

export function TeacherAccountPage({
  tab = 'profile',
}: {
  tab?: 'profile' | 'availability' | 'verification' | 'settings' | 'help';
}) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();

  const { data: bundle } = useQuery({
    queryKey: ['eco-teacher-profile'],
    queryFn: () =>
      ecoFetch<{
        profile: Record<string, unknown>;
        availability: Record<string, unknown>;
        latestVerification: Record<string, unknown> | null;
        verificationHistory: Array<Record<string, unknown>>;
      }>('/teacher-ecosystem/teacher/profile'),
  });

  const { data: sessionsData } = useQuery({
    queryKey: ['eco-active-sessions'],
    queryFn: () =>
      ecoFetch<{
        sessions: Array<{
          id: string;
          userAgent: string;
          ipAddress: string;
          lastActiveAt: string;
        }>;
      }>('/auth/sessions'),
    enabled: tab === 'settings',
  });

  const [fullName, setFullName] = useState('');
  const [professionalTitle, setProfessionalTitle] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [timezone, setTimezone] = useState('Asia/Tokyo');
  const [acceptingNewStudents, setAcceptingNewStudents] = useState(true);

  // Availability state
  const [weekdays, setWeekdays] = useState<Array<Record<string, unknown>>>([]);
  const [holidayDate, setHolidayDate] = useState('');

  // Verification state
  const [idUrl, setIdUrl] = useState('');
  const [qualUrl, setQualUrl] = useState('');
  const [verifNotes, setVerifNotes] = useState('');

  // Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);

  useEffect(() => {
    if (!bundle) return;
    const p = bundle.profile;
    setFullName(String(p.fullName ?? ''));
    setProfessionalTitle(String(p.professionalTitle ?? ''));
    setBio(String(p.bio ?? ''));
    setAvatarUrl(String(p.avatarUrl ?? ''));
    setTimezone(String(p.timezone ?? 'Asia/Tokyo'));
    setAcceptingNewStudents(p.acceptingNewStudents !== false);

    const av = bundle.availability;
    if (Array.isArray(av?.weekdays)) {
      setWeekdays(av.weekdays as Array<Record<string, unknown>>);
    }
  }, [bundle]);

  const updateProfileMutation = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      ecoFetch('/teacher-ecosystem/teacher/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-overview'] });
      pushToast({ title: 'Teacher profile updated', tone: 'success' });
    },
  });

  const saveAvailMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/availability', {
        method: 'PUT',
        body: JSON.stringify({
          timezone,
          weekdays,
          unavailableDates: holidayDate ? [holidayDate] : [],
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      pushToast({ title: 'Teaching availability saved', tone: 'success' });
    },
  });

  const submitVerifMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/teacher/verification', {
        method: 'POST',
        body: JSON.stringify({
          identityDocuments: idUrl ? [{ name: 'Identity Document', url: idUrl }] : [],
          qualificationDocuments: qualUrl ? [{ name: 'Qualification Certificate', url: qualUrl }] : [],
          notes: verifNotes,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-teacher-profile'] });
      pushToast({ title: 'Verification submitted for administrator review', tone: 'success' });
      setIdUrl('');
      setQualUrl('');
    },
    onError: (err: Error) => {
      pushToast({ title: 'Submission error', description: err.message, tone: 'error' });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      ecoFetch(`/auth/change-password/${user?.id}`, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      pushToast({ title: 'Password updated securely', tone: 'success' });
    },
    onError: (err: Error) => {
      pushToast({ title: 'Password change failed', description: err.message, tone: 'error' });
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) =>
      ecoFetch(`/auth/sessions/${sessionId}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-active-sessions'] });
      pushToast({ title: 'Session revoked', tone: 'info' });
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/auth/deactivate', {
        method: 'POST',
        body: JSON.stringify({ reason: 'Teacher requested account deactivation' }),
      }),
    onSuccess: () => {
      logout();
      void navigate('/login');
    },
  });

  if (tab === 'help') {
    const guides = [
      {
        title: 'Personal Teaching Contracts',
        badge: 'Workspace',
        bg: '#DBEAFE',
        text: '#1D4ED8',
        body: 'Students hire teachers per course enrollment (e.g., JLPT N4 or SSW Kaigo). Once you accept a hire request and payment is verified, a dedicated student workspace and private chat are created automatically.',
      },
      {
        title: 'Mock Exams & Student Diamonds',
        badge: 'Assessments',
        bg: '#EDE9FE',
        text: '#6D28D2',
        body: 'Teacher-authored mock exams assigned inside an active teaching contract are automatically exempt from per-question diamond deductions so your students are never double-charged.',
      },
      {
        title: 'Live Classrooms & Calendar Sync',
        badge: 'Teaching',
        bg: '#DCFCE7',
        text: '#15803D',
        body: 'Schedule private 1-on-1 or group sessions from Class Management or Calendar. Students see every session automatically converted to their local timezone with one-click join links.',
      },
      {
        title: 'Earnings, Ledger & Withdrawals',
        badge: 'Payouts',
        bg: '#FEF3C7',
        text: '#B45309',
        body: 'Every verified student payment settles into your Earnings ledger. Once available, request a withdrawal directly to your saved bank account from the Withdrawals section.',
      },
    ];
    return (
      <div className="space-y-6">
        {/* Creative Warm-Iridescent Educator Help Hero */}
        <div className="ts-assistant-card relative overflow-hidden rounded-[28px] p-6 text-[#111111] sm:p-9">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#111111] backdrop-blur-xs">
              <HelpCircle className="h-3.5 w-3.5" />
              Educator Knowledge Hub
            </span>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
              Educator Help &amp; Support
            </h1>
            <p className="mt-2 text-xs font-medium leading-relaxed text-[#111111]/80 sm:text-sm">
              Everything you need to run Knowmili Personal Teaching Contracts, Live Classrooms,
              Mock Exams, and Payouts smoothly across desktop and mobile.
            </p>
          </div>
        </div>

        {/* Full-Width Responsive Guide Cards Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {guides.map((guide) => (
            <article
              key={guide.title}
              className="ts-tactile-card flex flex-col justify-between rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-xs dark:border-white/10 dark:bg-[#1b1f27]"
            >
              <div>
                <span
                  className="inline-block rounded-full px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider"
                  style={{ backgroundColor: guide.bg, color: guide.text }}
                >
                  {guide.badge}
                </span>
                <h2 className="mt-4 text-base font-black text-[#111111] dark:text-white">
                  {guide.title}
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300 sm:text-[13px]">
                  {guide.body}
                </p>
              </div>
            </article>
          ))}
        </div>

        {/* Quick Support Contact Banner */}
        <div className="ts-tactile-card flex flex-col items-start justify-between gap-4 rounded-[24px] border border-black/[0.06] bg-white p-6 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#1b1f27]">
          <div>
            <h3 className="text-base font-black text-[#111111] dark:text-white">
              Need direct help from the Knowmili Educator Team?
            </h3>
            <p className="mt-1 text-xs text-neutral-500">
              Reach out anytime regarding verification, custom exam papers, or payout support.
            </p>
          </div>
          <a
            href="mailto:knowmiligames@gmail.com?subject=Teacher%20Studio%20Support"
            className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#111111] px-5 text-xs font-bold text-white transition hover:bg-neutral-800 sm:w-auto dark:bg-white dark:text-[#111111]"
          >
            Contact Support
          </a>
        </div>
      </div>
    );
  }

  if (tab === 'availability') {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return (
      <div className="ts-tactile-card mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-black">Teaching Availability & Holidays</h1>
        <div className="space-y-2.5">
          {dayNames.map((dName, idx) => {
            const entry = weekdays.find((w) => Number(w.dayOfWeek) === idx) ?? {
              dayOfWeek: idx,
              enabled: false,
              windows: [{ startTime: '09:00', endTime: '17:00' }],
            };
            const enabled = entry.enabled === true;
            return (
              <div
                key={dName}
                className="flex items-center justify-between rounded-2xl border border-slate-100 p-3.5 text-xs dark:border-slate-800"
              >
                <label className="flex items-center gap-2.5 font-extrabold">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => {
                      const next = dayNames.map((_, i) => {
                        const cur = weekdays.find((w) => Number(w.dayOfWeek) === i) ?? {
                          dayOfWeek: i,
                          enabled: false,
                          windows: [{ startTime: '09:00', endTime: '17:00' }],
                        };
                        return i === idx ? { ...cur, enabled: e.target.checked } : cur;
                      });
                      setWeekdays(next);
                    }}
                  />
                  {dName}
                </label>
                <span className="text-slate-500">
                  {enabled ? '09:00 – 18:00 (' + timezone + ')' : 'Unavailable'}
                </span>
              </div>
            );
          })}
        </div>
        <label className="block text-xs font-bold">
          Block Specific Holiday / Unavailable Date
          <input
            type="date"
            value={holidayDate}
            onChange={(e) => setHolidayDate(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <button
          type="button"
          onClick={() => saveAvailMutation.mutate()}
          className="rounded-full bg-black px-6 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
        >
          Save Availability
        </button>
      </div>
    );
  }

  if (tab === 'verification') {
    const status = String(bundle?.profile.verificationStatus ?? 'NOT_SUBMITTED');
    const latest = bundle?.latestVerification;
    return (
      <div className="ts-tactile-card mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-emerald-600" />
            <h1 className="text-2xl font-black">Identity & Credentials Verification</h1>
          </div>
          <StatusBadge status={status} />
        </div>

        {Boolean(latest?.rejectionReason) && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <strong>Rejection / Resubmission Feedback:</strong> {String(latest?.rejectionReason)}
          </div>
        )}

        <div className="space-y-4">
          <label className="block text-xs font-bold">
            Identity Document Secure File Reference *
            <input
              value={idUrl}
              onChange={(e) => setIdUrl(e.target.value)}
              placeholder="s3://knowmili-media/passport-or-id.pdf"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Teaching Qualification / JLPT Certificate Reference *
            <input
              value={qualUrl}
              onChange={(e) => setQualUrl(e.target.value)}
              placeholder="s3://knowmili-media/teaching-license.pdf"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Notes for Verification Team
            <textarea
              rows={2}
              value={verifNotes}
              onChange={(e) => setVerifNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <button
            type="button"
            disabled={(!idUrl.trim() && !qualUrl.trim()) || submitVerifMutation.isPending}
            onClick={() => submitVerifMutation.mutate()}
            className="rounded-full bg-black px-6 py-2.5 text-xs font-extrabold text-[#ADFF2F] disabled:opacity-40"
          >
            {status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED'
              ? 'Resubmit Verification'
              : 'Submit for Approval'}
          </button>
        </div>
      </div>
    );
  }

  if (tab === 'settings') {
    const activeSessions = sessionsData?.sessions ?? [];
    const summarizeAgent = (ua: string) => {
      const os = ua.includes('Mac OS')
        ? 'macOS'
        : ua.includes('Windows')
          ? 'Windows'
          : ua.includes('iPhone') || ua.includes('iPad')
            ? 'iOS'
            : ua.includes('Android')
              ? 'Android'
              : ua.includes('Linux')
                ? 'Linux'
                : 'Device';
      const browser = ua.includes('Edg/')
        ? 'Microsoft Edge'
        : ua.includes('Chrome/')
          ? 'Chrome / Brave'
          : ua.includes('Safari/')
            ? 'Safari'
            : ua.includes('Firefox/')
              ? 'Firefox'
              : 'Web Browser';
      return `${browser} on ${os}`;
    };

    return (
      <div className="space-y-6">
        {/* Top Security Header */}
        <div className="ts-tactile-card flex flex-col justify-between gap-4 rounded-[24px] border border-black/[0.06] bg-white p-6 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#1b1f27]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DBEAFE] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#1D4ED8]">
              <Lock className="h-3 w-3" />
              Account &amp; Security
            </span>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-[#111111] dark:text-white">
              Settings &amp; Security
            </h1>
            <p className="mt-0.5 text-xs text-neutral-500">
              Update your password, monitor active devices, and manage your Teacher Studio account.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#F1F2F6] px-4 py-2 text-xs font-bold text-[#111111] dark:bg-white/10 dark:text-white">
            <Monitor className="h-4 w-4 text-[#7C3AED]" />
            <span>
              {activeSessions.length || 1} Active Session{activeSessions.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {/* Full-Width Responsive 2-Column Bento Layout */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Password + Active Sessions */}
          <div className="space-y-6 lg:col-span-8">
            {/* Password Change */}
            <div className="ts-tactile-card space-y-4 rounded-[24px] border border-black/[0.06] bg-white p-6 dark:border-white/10 dark:bg-[#1b1f27]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EDE9FE] text-[#6D28D2]">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-black text-[#111111] dark:text-white">
                    Security &amp; Password Change
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Use at least 8 characters with a mix of letters and numbers.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="h-11 rounded-2xl border border-black/10 bg-[#F8F8FA] px-4 text-xs font-medium text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="h-11 rounded-2xl border border-black/10 bg-[#F8F8FA] px-4 text-xs font-medium text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
              </div>
              <button
                type="button"
                disabled={newPassword.length < 8 || changePasswordMutation.isPending}
                onClick={() => changePasswordMutation.mutate()}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#111111] px-6 text-xs font-bold text-white transition hover:bg-neutral-800 disabled:opacity-40 sm:w-auto dark:bg-white dark:text-[#111111]"
              >
                Update Password
              </button>
            </div>

            {/* Active Sessions */}
            <div className="ts-tactile-card space-y-4 rounded-[24px] border border-black/[0.06] bg-white p-6 dark:border-white/10 dark:bg-[#1b1f27]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#15803D]">
                  <Monitor className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-black text-[#111111] dark:text-white">
                    Active Login Sessions
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Revoke any device you no longer recognize.
                  </p>
                </div>
              </div>

              {activeSessions.length === 0 ? (
                <p className="rounded-2xl bg-[#F8F8FA] p-4 text-xs font-medium text-neutral-500 dark:bg-white/5">
                  Only your current session is active.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {activeSessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col gap-3 rounded-2xl border border-black/[0.06] bg-[#F8F8FA] p-4 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-white/8 dark:bg-white/5"
                    >
                      <div className="min-w-0">
                        <p className="font-extrabold text-[#111111] dark:text-white">
                          {summarizeAgent(s.userAgent)}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                          Last active: {new Date(s.lastActiveAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => revokeSessionMutation.mutate(s.id)}
                        className="w-full shrink-0 rounded-full border border-rose-200 bg-white px-4 py-1.5 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 sm:w-auto dark:border-rose-900/50 dark:bg-transparent"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Account Status + Deactivation */}
          <div className="space-y-6 lg:col-span-4">
            <div className="ts-assistant-card rounded-[24px] p-6 text-[#111111]">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#111111]/70">
                Security Tip
              </p>
              <h3 className="mt-2 text-lg font-black leading-snug">
                Keep your Teacher Studio protected
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#111111]/80">
                Revoke old browser sessions whenever you sign in from a shared studio computer. Your
                student contracts and payout history remain safely encrypted.
              </p>
            </div>

            <div className="rounded-[24px] border border-rose-200/80 bg-rose-50/60 p-6 dark:border-rose-900/50 dark:bg-rose-950/20">
              <span className="inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                Danger Zone
              </span>
              <h2 className="mt-3 text-base font-black text-rose-700 dark:text-rose-300">
                Account Deactivation
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                Deactivating hides your profile from the Marketplace and revokes all active login
                sessions.
              </p>
              <button
                type="button"
                onClick={() => setDeactivateConfirmOpen(true)}
                className="mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-rose-600 px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Deactivate Account
              </button>
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={deactivateConfirmOpen}
          title="Deactivate Teacher Account?"
          description="Your public marketplace profile will be hidden immediately and you will be signed out."
          confirmLabel="Deactivate"
          destructive
          onConfirm={() => deactivateMutation.mutate()}
          onClose={() => setDeactivateConfirmOpen(false)}
        />
      </div>
    );
  }

  return (
    <div className="ts-tactile-card mx-auto max-w-3xl space-y-6 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-2xl font-black">Public Teacher Profile Settings</h1>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-bold">
            Full Name
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="block text-xs font-bold">
            Profile Avatar URL
            <input
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
        </div>
        <label className="block text-xs font-bold">
          Professional Headline
          <input
            value={professionalTitle}
            onChange={(e) => setProfessionalTitle(e.target.value)}
            className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="block text-xs font-bold">
          Public Biography
          <textarea
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </label>
        <label className="flex items-center gap-2 text-xs font-extrabold">
          <input
            type="checkbox"
            checked={acceptingNewStudents}
            onChange={(e) => setAcceptingNewStudents(e.target.checked)}
          />
          Accepting new student hire requests in Marketplace
        </label>
        <button
          type="button"
          disabled={updateProfileMutation.isPending}
          onClick={() =>
            updateProfileMutation.mutate({
              fullName,
              avatarUrl,
              professionalTitle,
              bio,
              acceptingNewStudents,
            })
          }
          className="rounded-full bg-black px-6 py-2.5 text-xs font-extrabold text-[#ADFF2F]"
        >
          Save Profile Changes
        </button>
      </div>
    </div>
  );
}
