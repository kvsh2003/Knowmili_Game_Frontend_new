import { useParams } from 'react-router-dom';
import { Layers } from 'lucide-react';

export function AdminPlannedModulePage() {
  const { slug } = useParams();
  const title = (slug ?? 'module').replace(/-/g, ' ');

  return (
    <div className="rounded-2xl  -dashed -black/15 bg-white p-10 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6FDE8] text-[#000000]">
        <Layers className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-extrabold capitalize text-slate-900">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-500">
        This administrative module is registered in the Knowmili modular architecture and scheduled
        for Phase-2 implementation.
      </p>
    </div>
  );
}
