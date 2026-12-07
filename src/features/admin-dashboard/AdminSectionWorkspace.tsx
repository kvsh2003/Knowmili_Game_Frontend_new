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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl  -slate-200 bg-white p-6 shadow-md shadow-black/5">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#000000]">
            <Layers className="h-3.5 w-3.5" />
            {group}
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>
        </div>

        {primaryAction && (
          <Link
            to={primaryAction.to}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#000000] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-black/5 hover:bg-[#6844BF]"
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
            className="flex items-start gap-3 rounded-2xl  -slate-200 bg-white p-4 shadow-md shadow-black/5"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#63BF47]" />
            <div>
              <p className="text-xs font-bold text-slate-900">{cap}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Configured in the Knowmili modular architecture.
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
