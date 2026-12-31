import { Building2, ExternalLink } from 'lucide-react';
import {
  useDirectMarketingAds,
  type DirectMarketingPageKey,
  type DirectMarketingPosition,
} from './directMarketingShared';

export function DirectMarketingBanner({
  pageKey,
  position,
}: {
  pageKey: DirectMarketingPageKey;
  position?: DirectMarketingPosition;
}) {
  const ads = useDirectMarketingAds(pageKey, position);
  if (ads.length === 0) return null;

  return (
    <div className="space-y-3">
      {ads.map((ad) => (
        <div
          key={ad.id}
          className="overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50/90 via-white to-emerald-50/80 p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 pb-3">
            <div className="flex items-center gap-3">
              {ad.companyLogoUrl ? (
                <img
                  src={ad.companyLogoUrl}
                  alt={ad.companyName}
                  className="h-10 w-10 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
                  <Building2 className="h-5 w-5" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-900">{ad.companyName}</span>
                  <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-amber-900">
                    Sponsored
                  </span>
                </div>
                {ad.tagline && (
                  <p className="text-[11px] font-medium text-slate-600">{ad.tagline}</p>
                )}
              </div>
            </div>

            {ad.propertiesPageUrl && (
              <a
                href={ad.propertiesPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-black px-3.5 py-1.5 text-[11px] font-extrabold text-[#ADFF2F] transition hover:opacity-90"
              >
                <span>View All Properties</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {ad.properties.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {ad.properties.slice(0, 5).map((prop, idx) => (
                <a
                  key={prop.id || idx}
                  href={prop.linkUrl || ad.propertiesPageUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-black hover:shadow-md"
                >
                  {prop.imageUrl ? (
                    <img
                      src={prop.imageUrl}
                      alt={prop.title}
                      className="h-20 w-full object-cover transition group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-20 w-full items-center justify-center bg-slate-100 text-slate-400">
                      <Building2 className="h-6 w-6" />
                    </div>
                  )}
                  <div className="p-2">
                    <p className="truncate text-[11px] font-extrabold text-slate-900">
                      {prop.title || 'Featured Property'}
                    </p>
                    <p className="truncate text-[10px] font-semibold text-slate-500">
                      {prop.location}
                    </p>
                    {prop.price && (
                      <p className="mt-0.5 text-[11px] font-black text-emerald-600">{prop.price}</p>
                    )}
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
