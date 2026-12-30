import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';

interface AdminSectionWorkspaceProps {
  group: string;
  title: string;
  description: string;
  capabilities: string[];
  primaryAction?: { label: string; to: string };
}

export function AdminSectionWorkspace({
  group,
  title,
  description,
  capabilities,
  primaryAction,
}: AdminSectionWorkspaceProps) {
  return (
    <div className="space-y-6">
      <div className="sw-tactile-card flex flex-wrap items-center justify-between gap-4 rounded-[26px] border border-black/[0.06] bg-white p-6 dark:border-white/10 dark:bg-[#1b1f27]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1 text-[11px] font-extrabold tracking-wider text-violet-700 uppercase">
            <Layers className="h-3.5 w-3.5" />
            {group}
          </span>
          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-[#111111] dark:text-white">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-xs font-medium text-neutral-500 sm:text-sm dark:text-neutral-400">
            {description}
          </p>
        </div>

        {primaryAction && (
          <Link
            to={primaryAction.to}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-neutral-800 dark:bg-white dark:text-[#111111]"
          >
            <span>{primaryAction.label}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {capabilities.map((cap) => (
          <div
            key={cap}
            className="sw-tactile-card flex items-start gap-3 rounded-[24px] border border-black/[0.06] bg-white p-5 dark:border-white/10 dark:bg-[#1b1f27]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#111111] dark:text-white">{cap}</p>
              <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                Configured in the Knowmili modular architecture.
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
