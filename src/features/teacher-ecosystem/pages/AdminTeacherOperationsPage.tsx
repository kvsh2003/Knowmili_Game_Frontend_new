import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ShieldCheck, Sliders, X } from 'lucide-react';
import { ecoFetch } from '../api/ecosystemClient';
import {
  StatusBadge,
  formatMoney,
  useEcosystemToast,
} from '../components/EcosystemUiPrimitives';

export function AdminTeacherOperationsPage({
  initialTab = 'verifications',
}: {
  initialTab?:
    | 'verifications'
    | 'contracts'
    | 'finances'
    | 'payouts'
    | 'moderation'
    | 'subjects'
    | 'audit';
}) {
  const queryClient = useQueryClient();
  const { pushToast } = useEcosystemToast();
  const [tab, setTab] = useState(initialTab);
  const [commissionPercent, setCommissionPercent] = useState(20);
  const [payoutHoldDays, setPayoutHoldDays] = useState(0);
  const [minWithdrawalJpy, setMinWithdrawalJpy] = useState(3000);
  const [rejectionNote, setRejectionNote] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const { data, isLoading } = useQuery({
    queryKey: ['eco-admin-overview'],
    queryFn: () =>
      ecoFetch<{
        config: {
          defaultCommissionPercent: number;
          payoutHoldDays: number;
          minWithdrawalJpy: number;
        };
        analytics: {
          totalTeachers: number;
          verifiedTeachers: number;
          pendingVerifications: number;
          activeContracts: number;
          totalGrossVolume: number;
          totalPlatformCommission: number;
          pendingPayoutsCount: number;
          pendingRefundsCount: number;
          openDisputesCount: number;
        };
        verifications: Array<Record<string, unknown>>;
        contracts: Array<Record<string, unknown>>;
        payments: Array<Record<string, unknown>>;
        payouts: Array<Record<string, unknown>>;
        refunds: Array<Record<string, unknown>>;
        reports: Array<Record<string, unknown>>;
        disputes: Array<Record<string, unknown>>;
        reviews: Array<Record<string, unknown>>;
        auditLogs: Array<Record<string, unknown>>;
        subjectRequests: Array<Record<string, unknown>>;
      }>('/teacher-ecosystem/admin/overview'),
  });

  useEffect(() => {
    if (data?.config) {
      setCommissionPercent(data.config.defaultCommissionPercent);
      setPayoutHoldDays(data.config.payoutHoldDays);
      setMinWithdrawalJpy(data.config.minWithdrawalJpy);
    }
  }, [data?.config]);

  const decideVerifMutation = useMutation({
    mutationFn: (vars: {
      id: string;
      status: 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';
      rejectionReason?: string;
    }) =>
      ecoFetch(`/teacher-ecosystem/admin/verifications/${vars.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          status: vars.status,
          rejectionReason: vars.rejectionReason,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-admin-overview'] });
      pushToast({ title: 'Teacher verification decision recorded', tone: 'success' });
    },
  });

  const saveCommissionMutation = useMutation({
    mutationFn: () =>
      ecoFetch('/teacher-ecosystem/admin/commission-config', {
        method: 'PUT',
        body: JSON.stringify({
          defaultCommissionPercent: commissionPercent,
          payoutHoldDays,
          minWithdrawalJpy,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-admin-overview'] });
      pushToast({ title: 'Platform commission & payout configuration saved', tone: 'success' });
    },
  });

  const processPayoutMutation = useMutation({
    mutationFn: (vars: { id: string; status: 'COMPLETED' | 'REJECTED' }) =>
      ecoFetch(`/teacher-ecosystem/admin/payouts/${vars.id}/process`, {
        method: 'POST',
        body: JSON.stringify({ status: vars.status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-admin-overview'] });
      pushToast({ title: 'Payout updated & ledger reconciled', tone: 'success' });
    },
  });

  const resolveRefundMutation = useMutation({
    mutationFn: (vars: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      ecoFetch(`/teacher-ecosystem/admin/refunds/${vars.id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ status: vars.status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-admin-overview'] });
      pushToast({ title: 'Refund resolved & ledger updated', tone: 'success' });
    },
  });

  const moderateMutation = useMutation({
    mutationFn: (vars: {
      kind: 'review' | 'report' | 'dispute';
      id: string;
      status: string;
    }) =>
      ecoFetch(`/teacher-ecosystem/admin/moderation/${vars.kind}/${vars.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: vars.status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['eco-admin-overview'] });
      pushToast({ title: 'Moderation action recorded', tone: 'success' });
    },
  });

  if (isLoading || !data) {
    return <div className="h-64 animate-pulse rounded-3xl bg-white p-6" />;
  }

  const a = data.analytics;

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#ADFF2F] px-3 py-0.5 text-[10px] font-black text-black">
          <ShieldCheck className="h-3 w-3" />
          INTERNAL MARKETPLACE OPERATIONS
        </span>
        <h1 className="mt-2 text-2xl font-black">Teacher Marketplace & Ecosystem Operations</h1>
      </div>

      {/* Platform Marketplace Analytics */}
      <div className="grid gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-slate-400">Verified Teachers</span>
          <p className="mt-1 text-xl font-black">
            {a.verifiedTeachers} / {a.totalTeachers}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-slate-400">Pending Verifications</span>
          <p className="mt-1 text-xl font-black text-amber-600">{a.pendingVerifications}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-slate-400">Active Contracts</span>
          <p className="mt-1 text-xl font-black">{a.activeContracts}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-slate-400">Gross Volume</span>
          <p className="mt-1 text-xl font-black">{formatMoney(a.totalGrossVolume)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-slate-400">Platform Commission</span>
          <p className="mt-1 text-xl font-black text-emerald-600">
            {formatMoney(a.totalPlatformCommission)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[10px] font-bold text-slate-400">Open Disputes</span>
          <p className="mt-1 text-xl font-black text-rose-600">{a.openDisputesCount}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['verifications', 'Teacher Verifications'],
            ['contracts', 'Teaching Contracts'],
            ['finances', 'Commission, Payments & Refunds'],
            ['payouts', 'Teacher Payouts'],
            ['moderation', 'Reviews & Disputes Moderation'],
            ['subjects', 'Subject Requests'],
            ['audit', 'Audit Logs'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-1.5 text-xs font-extrabold ${
              tab === id ? 'bg-black text-[#ADFF2F]' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'verifications' && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold">Teacher Identity & Certificate Submissions</h2>
            <input
              value={rejectionNote}
              onChange={(e) => setRejectionNote(e.target.value)}
              placeholder="Optional rejection/resubmission reason..."
              className="h-9 w-72 rounded-xl border border-slate-200 px-3 text-xs"
            />
          </div>
          {data.verifications.length === 0 ? (
            <p className="text-xs text-slate-400">No verification submissions yet.</p>
          ) : (
            data.verifications.map((v) => {
              const t = v.teacher as { displayName?: string; email?: string } | null;
              return (
                <div
                  key={String(v.id)}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 p-4 text-xs"
                >
                  <div>
                    <p className="font-extrabold">
                      {t?.displayName ?? String(v.teacherId)} ({t?.email ?? ''})
                    </p>
                    <p className="text-slate-500">Notes: {String(v.notes || 'None')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={String(v.status)} />
                    <button
                      type="button"
                      onClick={() =>
                        decideVerifMutation.mutate({ id: String(v.id), status: 'APPROVED' })
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 font-extrabold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decideVerifMutation.mutate({
                          id: String(v.id),
                          status: 'RESUBMISSION_REQUIRED',
                          rejectionReason: rejectionNote || 'Please upload clearer certificate copy.',
                        })
                      }
                      className="rounded-full border border-amber-300 px-3 py-1.5 font-bold text-amber-700"
                    >
                      Request Resubmission
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decideVerifMutation.mutate({
                          id: String(v.id),
                          status: 'REJECTED',
                          rejectionReason: rejectionNote || 'Credentials could not be verified.',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-rose-300 px-3 py-1.5 font-bold text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'contracts' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">All Teaching Contracts</h2>
          <div className="mt-4 space-y-2">
            {data.contracts.map((c) => (
              <div
                key={String(c.id)}
                className="flex flex-wrap items-center justify-between rounded-2xl border border-slate-100 p-3.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold">{String(c.contractNumber)}</span> •{' '}
                  <strong>{String(c.courseTitle)}</strong>
                  <p className="text-slate-500">
                    Student:{' '}
                    {(c.student as { displayName?: string } | null)?.displayName ?? 'Student'} →
                    Teacher:{' '}
                    {(c.teacher as { displayName?: string } | null)?.displayName ?? 'Teacher'}
                  </p>
                </div>
                <StatusBadge status={String(c.status)} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'finances' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Sliders className="h-4 w-4 text-emerald-600" />
              Configurable Platform Commission & Settlement Rules
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <label className="block text-xs font-bold">
                Platform Commission (%)
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={commissionPercent}
                  onChange={(e) => setCommissionPercent(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                Payout Hold Days
                <input
                  type="number"
                  min={0}
                  value={payoutHoldDays}
                  onChange={(e) => setPayoutHoldDays(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                Minimum Withdrawal (JPY ¥)
                <input
                  type="number"
                  min={0}
                  value={minWithdrawalJpy}
                  onChange={(e) => setMinWithdrawalJpy(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => saveCommissionMutation.mutate()}
              className="mt-4 rounded-full bg-black px-5 py-2 text-xs font-extrabold text-[#ADFF2F]"
            >
              Save Commission Config
            </button>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-extrabold">Student Refund Requests</h2>
            {data.refunds.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">No refund requests submitted.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {data.refunds.map((rf) => (
                  <div
                    key={String(rf.id)}
                    className="flex flex-wrap items-center justify-between rounded-2xl border border-slate-100 p-3.5 text-xs"
                  >
                    <div>
                      <span className="font-bold">
                        Amount: {formatMoney(Number(rf.requestedAmount), String(rf.currency))}
                      </span>
                      <p className="text-slate-500">Reason: {String(rf.reason)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={String(rf.status)} />
                      {rf.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              resolveRefundMutation.mutate({
                                id: String(rf.id),
                                status: 'APPROVED',
                              })
                            }
                            className="rounded-full bg-emerald-600 px-3 py-1 font-bold text-white"
                          >
                            Approve Refund
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              resolveRefundMutation.mutate({
                                id: String(rf.id),
                                status: 'REJECTED',
                              })
                            }
                            className="rounded-full border border-rose-200 px-3 py-1 font-bold text-rose-600"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Teacher Withdrawal Requests</h2>
          {data.payouts.length === 0 ? (
            <p className="mt-3 text-xs text-slate-400">No withdrawal requests yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {data.payouts.map((po) => (
                <div
                  key={String(po.id)}
                  className="flex flex-wrap items-center justify-between rounded-2xl border border-slate-100 p-3.5 text-xs"
                >
                  <div>
                    <span className="font-extrabold">{String(po.payoutRef)}</span> •{' '}
                    {formatMoney(Number(po.amount), String(po.currency))}
                    <p className="text-slate-500">
                      Teacher:{' '}
                      {(po.teacher as { displayName?: string } | null)?.displayName ?? 'Teacher'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={String(po.status)} />
                    {po.status === 'REQUESTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            processPayoutMutation.mutate({
                              id: String(po.id),
                              status: 'COMPLETED',
                            })
                          }
                          className="rounded-full bg-emerald-600 px-3.5 py-1 font-bold text-white"
                        >
                          Mark Settled
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            processPayoutMutation.mutate({
                              id: String(po.id),
                              status: 'REJECTED',
                            })
                          }
                          className="rounded-full border border-rose-200 px-3 py-1 font-bold text-rose-600"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'moderation' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-extrabold">Review Moderation</h2>
            <div className="mt-3 space-y-2">
              {data.reviews.map((rv) => (
                <div
                  key={String(rv.id)}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs"
                >
                  <div>
                    <span className="font-bold">★ {String(rv.overallRating)}</span> —{' '}
                    {String(rv.comment)}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={String(rv.status)} />
                    <button
                      type="button"
                      onClick={() =>
                        moderateMutation.mutate({
                          kind: 'review',
                          id: String(rv.id),
                          status: rv.status === 'HIDDEN' ? 'PUBLISHED' : 'HIDDEN',
                        })
                      }
                      className="rounded-full border border-slate-200 px-3 py-1 font-bold"
                    >
                      {rv.status === 'HIDDEN' ? 'Restore' : 'Hide'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-extrabold">Reported Users & Disputes</h2>
            <div className="mt-3 space-y-2">
              {data.reports.map((rp) => (
                <div
                  key={String(rp.id)}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs"
                >
                  <span>
                    [{String(rp.targetType)}] {String(rp.reason)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      moderateMutation.mutate({
                        kind: 'report',
                        id: String(rp.id),
                        status: 'RESOLVED',
                      })
                    }
                    className="rounded-full bg-black px-3 py-1 font-bold text-[#ADFF2F]"
                  >
                    Resolve ({String(rp.status)})
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-extrabold">Teacher Subject Requests</h2>
          {(data.subjectRequests ?? []).length === 0 ? (
            <p className="text-xs text-slate-400">No subject requests yet.</p>
          ) : (
            (data.subjectRequests ?? []).map((request) => {
              const teacher = request.teacher as { displayName?: string; email?: string } | null;
              return (
                <div
                  key={String(request.id)}
                  className="rounded-2xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                >
                  <p className="font-extrabold">{String(request.subjectName)}</p>
                  <p className="mt-1 text-slate-500">
                    {teacher?.displayName ?? 'Teacher'} • {String(request.status)}
                    {request.requestAddToPlatform ? ' • asked Knowmili to add this subject' : ''}
                  </p>
                  <p className="mt-2 text-slate-600">{String(request.qualifications ?? '')}</p>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'audit' && (
        <div className="rounded-3xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-extrabold">Ecosystem Security & Operational Audit Logs</h2>
          <div className="mt-3 space-y-2 text-xs">
            {data.auditLogs.map((al) => (
              <div
                key={String(al.id)}
                className="flex items-center justify-between border-b border-slate-100 pb-2"
              >
                <span className="font-semibold">
                  [{String(al.actorRole)}] {String(al.label || al.action)}
                </span>
                <span className="text-[11px] text-slate-400">
                  {al.createdAt ? new Date(String(al.createdAt)).toLocaleString() : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
