import { formatStudyTime } from '@/features/courses/studyTime';
import type { SiteActivityReport } from '@/features/activity/siteActivity';

export function SiteActivityDailyReport({
  report,
  emptyLabel = 'The website timer starts when this user opens the site.',
  selectedDay,
}: {
  report: SiteActivityReport | null | undefined;
  emptyLabel?: string;
  selectedDay?: string;
}) {
  if (!report) {
    return (
      <div className="rounded-[28px] bg-white p-5 text-sm text-slate-500 shadow-md shadow-black/5">
        {emptyLabel}
      </div>
    );
  }

  const visibleDays = selectedDay ? report.days.filter((day) => day.day === selectedDay) : report.days;
  const loginDays = visibleDays.filter((day) => day.loggedIn);
  const questionCount = visibleDays.reduce((sum, day) => sum + day.questions.length, 0);
  const questionTime = visibleDays.reduce(
    (sum, day) => sum + day.questions.reduce((inner, question) => inner + Number(question.timeMs ?? 0), 0),
    0,
  );
  const selectedDayReport = selectedDay ? visibleDays[0] : null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['First visit', report.firstSeenAt ? new Date(report.firstSeenAt).toLocaleString() : '—'],
          ['Time on website', formatStudyTime(report.totalActiveMs)],
          [
            selectedDay ? 'This day on website' : 'Today on website',
            formatStudyTime(selectedDay ? selectedDayReport?.activeMs ?? 0 : report.todayMs),
          ],
          ['Login days', String(selectedDay ? (selectedDayReport?.loggedIn ? 1 : 0) : loginDays.length)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white p-4 shadow-md shadow-black/5">
            <p className="text-[11px] font-extrabold tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-black">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['Last seen', report.lastSeenAt ? new Date(report.lastSeenAt).toLocaleString() : '—'],
          ['Questions timed', String(questionCount)],
          ['Time on questions', formatStudyTime(questionTime)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-[#11183C] p-4 text-white">
            <p className="text-[11px] font-extrabold text-[#ADFF2F]">{label}</p>
            <p className="mt-1 text-lg font-black">{value}</p>
          </div>
        ))}
      </div>
      {loginDays.length > 0 && (
        <div className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
          <h3 className="text-base font-black">Login days</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {loginDays.map((day) => (
              <span key={day.day} className="rounded-full bg-[#F6FDE8] px-3 py-1 text-[11px] font-bold">
                {day.day}
                {day.loginCount > 0 ? ` · ${day.loginCount} login${day.loginCount === 1 ? '' : 's'}` : ''}
              </span>
            ))}
          </div>
        </div>
      )}
      {visibleDays.length === 0 ? (
        <div className="rounded-[28px] bg-white p-5 text-sm text-slate-500 shadow-md shadow-black/5">
          {selectedDay ? `No website progress recorded for ${selectedDay}.` : emptyLabel}
        </div>
      ) : (
        visibleDays.map((day) => (
          <article key={day.day} className="rounded-[28px] bg-white p-5 shadow-md shadow-black/5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black">{day.day}</h3>
                <p className="text-xs text-slate-500">
                  {day.loggedIn ? 'Logged in' : 'No login recorded'} · {day.visits} visit
                  {day.visits === 1 ? '' : 's'} · {day.pageViews.length} page view
                  {day.pageViews.length === 1 ? '' : 's'}
                </p>
              </div>
              <span className="rounded-full bg-[#F6FDE8] px-3 py-1 font-mono text-xs font-extrabold">
                {formatStudyTime(day.activeMs)}
              </span>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <p className="text-[11px] font-extrabold tracking-wide text-slate-400">SECTIONS</p>
                {day.sections.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No section time yet.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {day.sections
                      .slice()
                      .sort((a, b) => b.activeMs - a.activeMs)
                      .map((section) => (
                        <div key={section.section} className="rounded-2xl bg-slate-50 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2 font-extrabold">
                            <span>{section.section}</span>
                            <span className="font-mono">{formatStudyTime(section.activeMs)}</span>
                          </div>
                          <p className="mt-1 text-slate-500">
                            {section.visits} visit{section.visits === 1 ? '' : 's'}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
              <div>
                <p className="text-[11px] font-extrabold tracking-wide text-slate-400">PAGES</p>
                {day.pages.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No pages recorded yet.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {day.pages
                      .slice()
                      .sort((a, b) => b.activeMs - a.activeMs)
                      .map((page) => (
                        <div key={page.path} className="rounded-2xl bg-slate-50 px-3 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2 font-extrabold">
                            <span>{page.title || page.path}</span>
                            <span className="font-mono">{formatStudyTime(page.activeMs)}</span>
                          </div>
                          <p className="mt-1 break-all text-slate-500">
                            {page.path} · {page.section} · {page.visits} visit{page.visits === 1 ? '' : 's'}
                          </p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[11px] font-extrabold tracking-wide text-slate-400">QUESTIONS</p>
              {day.questions.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No question times recorded on this day.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {day.questions.map((question, index) => (
                    <div key={`${question.questionId}-${question.answeredAt}-${index}`} className="rounded-2xl bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex items-start justify-between gap-2 font-extrabold">
                        <span>{question.prompt || 'Question'}</span>
                        <span className="shrink-0 font-mono">{formatStudyTime(question.timeMs)}</span>
                      </div>
                      <p className="mt-1 text-slate-500">
                        {question.source || 'exam'}
                        {question.levelNumber ? ` · Level ${question.levelNumber}` : ''}
                        {typeof question.correct === 'boolean' ? (question.correct ? ' · Correct' : ' · Wrong') : ''}
                        {question.answeredAt ? ` · ${new Date(question.answeredAt).toLocaleTimeString()}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4">
              <p className="text-[11px] font-extrabold tracking-wide text-slate-400">PAGE VISITS</p>
              {day.pageViews.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No page visits recorded.</p>
              ) : (
                <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                  {day.pageViews
                    .slice()
                    .reverse()
                    .map((view, index) => (
                      <p key={`${view.path}-${view.at}-${index}`} className="text-xs text-slate-600">
                        <span className="font-bold">{new Date(view.at).toLocaleTimeString()}</span>
                        {' · '}
                        {view.title || view.path}
                        {' · '}
                        <span className="text-slate-400">{view.path}</span>
                      </p>
                    ))}
                </div>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
