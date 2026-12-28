import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info';
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => undefined,
});

export function useEcosystemToast() {
  return useContext(ToastContext);
}

export function EcosystemToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[90] flex w-full max-w-sm flex-col gap-2.5"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-3.5 shadow-xl backdrop-blur-md transition-all ${
              t.tone === 'success'
                ? 'border-emerald-200 bg-white/95 text-slate-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-white'
                : t.tone === 'error'
                  ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
                  : 'border-slate-200 bg-white/95 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
            }`}
          >
            {t.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
            ) : t.tone === 'error' ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-extrabold">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-[11px] opacity-80">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="rounded-lg p-1 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const s = (status || 'PENDING').toUpperCase();
  const styles: Record<string, string> = {
    APPROVED: 'bg-[#ECFDF5] text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    VERIFIED: 'bg-[#ECFDF5] text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    ACTIVE: 'bg-[#F6FDE8] text-[#2E7D1B] border-lime-300 dark:bg-lime-950/50 dark:text-[#ADFF2F] dark:border-lime-800',
    PUBLISHED: 'bg-[#F6FDE8] text-[#2E7D1B] border-lime-300 dark:bg-lime-950/50 dark:text-[#ADFF2F] dark:border-lime-800',
    SUCCEEDED: 'bg-[#ECFDF5] text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    GRADED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    PRESENT: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    ONLINE: 'bg-[#F6FDE8] text-[#2E7D1B] border-lime-300 dark:bg-lime-950/50 dark:text-[#ADFF2F] dark:border-lime-800',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    REQUESTED: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    AWAITING_PAYMENT: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    SUBMITTED: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    SCHEDULED: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    NEEDS_ATTENTION: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    OVERDUE: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    FAILED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    PAYMENT_FAILED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };
  const cls =
    styles[s] ??
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tracking-tight ${cls}`}
    >
      {s.replace(/_/g, ' ')}
    </span>
  );
}

export function KpiGridSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mt-4 h-7 w-16 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function EmptyStateCard({
  title,
  description,
  actionLabel,
  onAction,
  mascot = '/images_hero/Graduation Dog Reading Mascot.png',
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  mascot?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900/60">
      <img
        src={mascot}
        alt="Knowmili Mascot"
        className="h-20 w-20 rounded-2xl object-contain"
      />
      <h3 className="mt-3 text-base font-extrabold text-slate-900 dark:text-white">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-extrabold text-[#ADFF2F] shadow-sm transition hover:bg-neutral-800 dark:bg-[#ADFF2F] dark:text-black dark:hover:bg-[#9BE629]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ModalShell({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
    >
      <div
        className={`max-h-[90vh] w-full ${maxWidthClass} flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900`}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ModalShell open={open} title={title} onClose={onClose} maxWidthClass="max-w-md">
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`rounded-full px-5 py-2 text-xs font-extrabold transition ${
            destructive
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'bg-black text-[#ADFF2F] hover:bg-neutral-800 dark:bg-[#ADFF2F] dark:text-black'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

export function BarTrendChart({
  data,
  emptyLabel = 'No recorded data for this period yet',
  unitPrefix = '',
  unitSuffix = '',
}: {
  data: Array<{ label: string; value: number }>;
  emptyLabel?: string;
  unitPrefix?: string;
  unitSuffix?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-2xl bg-slate-50 text-xs font-semibold text-slate-400 dark:bg-slate-800/50">
        {emptyLabel}
      </div>
    );
  }
  const maxVal = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-44 items-end gap-3 pt-6">
      {data.map((item) => {
        const pct = Math.max(8, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label} className="group relative flex flex-1 flex-col items-center gap-2">
            <span className="text-[10px] font-extrabold text-slate-600 dark:text-slate-300">
              {unitPrefix}
              {item.value.toLocaleString()}
              {unitSuffix}
            </span>
            <div className="flex h-28 w-full items-end rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <div
                style={{ height: `${pct}%` }}
                className="w-full rounded-lg bg-[#ADFF2F] transition-all duration-300 group-hover:bg-emerald-500"
              />
            </div>
            <span className="truncate text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function RadialProgressRing({
  percentage,
  size = 84,
  label,
}: {
  percentage: number;
  size?: number;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(percentage)));
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="inline-flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-slate-100 dark:text-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#63BF47"
            strokeWidth={stroke}
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute text-sm font-black text-slate-900 dark:text-white">
          {clamped}%
        </span>
      </div>
      {label && (
        <span className="mt-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
          {label}
        </span>
      )}
    </div>
  );
}

export function formatMoney(amount: number, currency = 'JPY'): string {
  const code = String(currency || 'JPY').toUpperCase();
  const value = Number(amount || 0);
  if (code === 'USD') {
    return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (code === 'JPY' || code === 'KRW') {
    const symbol = code === 'KRW' ? '₩' : '¥';
    return `${symbol}${Math.round(value).toLocaleString()}`;
  }
  if (code === 'EUR') {
    return `€${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (code === 'GBP') {
    return `£${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (code === 'AUD') {
    return `A$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (code === 'CAD') {
    return `C$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (code === 'LKR') {
    return `Rs ${Math.round(value).toLocaleString()}`;
  }
  return `${code} ${value.toLocaleString()}`;
}
