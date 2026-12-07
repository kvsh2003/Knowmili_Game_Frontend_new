import { Image, Music, Video, FileText } from 'lucide-react';

const MEDIA_TYPES = [
  { label: 'Images', count: 'S3 Bucket Ready', Icon: Image },
  { label: 'Audio', count: 'Presigned Upload', Icon: Music },
  { label: 'Videos', count: 'Streaming Ready', Icon: Video },
  { label: 'Documents & Diagrams', count: 'Metadata Tracked', Icon: FileText },
] as const;

export function AdminMediaPage({
  initialFilter = 'all',
}: {
  initialFilter?: 'all' | 'image' | 'audio';
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {initialFilter === 'image'
            ? 'Images & Diagrams'
            : initialFilter === 'audio'
              ? 'Audio & Video'
              : 'All Media Assets'}
        </h1>
        <p className="text-sm text-slate-500">
          S3-compatible object storage with PostgreSQL metadata, license tracking, and active
          reference protection.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {MEDIA_TYPES.map((mt) => {
          const Icon = mt.Icon;
          return (
            <div key={mt.label} className="rounded-2xl  -slate-200 bg-white p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6FDE8] text-[#000000]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-sm font-extrabold text-slate-900">{mt.label}</h2>
              <p className="text-xs text-slate-500">{mt.count}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
