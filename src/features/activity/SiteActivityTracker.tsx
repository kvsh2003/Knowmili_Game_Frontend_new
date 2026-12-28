import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Clock3 } from 'lucide-react';
import { formatStudyTime } from '@/features/courses/studyTime';
import { useAuthStore } from '@/stores/auth.store';
import {
  loadSiteActivity,
  postSiteActivity,
  siteSectionFromPath,
  siteTitleFromPath,
  type SiteActivityReport,
} from '@/features/activity/siteActivity';

export function SiteActivityTracker({ compact = false }: { compact?: boolean }) {
  const user = useAuthStore((state) => state.user);
  const { pathname } = useLocation();
  const userId = user?.id ?? '';
  const pathRef = useRef(pathname);
  const lastPathRef = useRef('');
  pathRef.current = pathname;
  const [report, setReport] = useState<SiteActivityReport | null>(null);
  const [receivedAt, setReceivedAt] = useState(0);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    const loginKey = `knowmili_site_login_${userId}_${new Date().toISOString().slice(0, 10)}`;
    const shouldLogin = sessionStorage.getItem(loginKey) !== '1';
    const send = (action: 'enter' | 'heartbeat' | 'leave' | 'page', keepalive = false) => {
      const path = pathRef.current;
      return postSiteActivity({
        userId,
        action,
        path,
        title: siteTitleFromPath(path),
        section: siteSectionFromPath(path),
        login: action === 'enter' ? shouldLogin : undefined,
        keepalive,
      }).then((body) => {
        if (!stopped && body && action !== 'leave') {
          setReport(body);
          setReceivedAt(Date.now());
        }
        return body;
      });
    };

    lastPathRef.current = pathRef.current;
    if (shouldLogin) sessionStorage.setItem(loginKey, '1');
    void send('enter');
    const beat = window.setInterval(() => {
      void send('heartbeat');
    }, 15000);
    const onLeave = () => {
      void send('leave', true);
    };
    window.addEventListener('pagehide', onLeave);
    return () => {
      stopped = true;
      window.clearInterval(beat);
      window.removeEventListener('pagehide', onLeave);
      void send('leave', true);
    };
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    if (!lastPathRef.current || lastPathRef.current === pathname) {
      lastPathRef.current = pathname;
      return;
    }
    lastPathRef.current = pathname;
    void postSiteActivity({
      userId,
      action: 'page',
      path: pathname,
      title: siteTitleFromPath(pathname),
      section: siteSectionFromPath(pathname),
    }).then((body) => {
      if (body) {
        setReport(body);
        setReceivedAt(Date.now());
      }
    });
  }, [pathname, userId]);

  useEffect(() => {
    if (!userId) return;
    void loadSiteActivity(userId).then((body) => {
      if (body) {
        setReport(body);
        setReceivedAt(Date.now());
      }
    });
  }, [userId]);

  if (!userId) return null;

  const liveMs = report
    ? report.totalActiveMs + (report.running ? Math.max(0, Date.now() - receivedAt) : 0)
    : 0;
  const todayMs = report
    ? report.todayMs + (report.running ? Math.max(0, Date.now() - receivedAt) : 0)
    : 0;
  void tick;

  const progressTo =
    user?.role === 'ADMIN' ? `/admin/student/${userId}` : `/${userId}/dashboard/progress`;

  return (
    <Link
      to={progressTo}
      title={
        report?.firstSeenAt
          ? `On the website since ${new Date(report.firstSeenAt).toLocaleDateString()} · Today ${formatStudyTime(todayMs)}`
          : 'Website timer'
      }
      className={
        compact
          ? 'inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-extrabold text-emerald-800'
          : 'inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-800'
      }
    >
      <Clock3 className="h-3.5 w-3.5" />
      <span className="font-mono">{formatStudyTime(liveMs)}</span>
    </Link>
  );
}
