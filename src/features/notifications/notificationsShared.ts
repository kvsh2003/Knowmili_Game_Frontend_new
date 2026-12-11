import { useCallback, useEffect, useState } from 'react';
import { env } from '@/config/env';

export type NotificationTone = 'lime' | 'orange' | 'rose' | 'sky' | 'purple' | 'neutral';
export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface NotificationChannels {
  navbarDropdown: boolean;
  dashboardCard: boolean;
  topBanner: boolean;
}

export interface AutomatedNotificationRule {
  ruleKey: string;
  label: string;
  triggerDescription: string;
  enabled: boolean;
  titleTemplate: string;
  messageTemplate: string;
  badgeTemplate: string;
  tone: NotificationTone;
  priority: NotificationPriority;
  actionLabel: string;
  actionTarget: string;
  channels: NotificationChannels;
  dismissible: boolean;
  isRoutineReminder: boolean;
}

export interface NotificationSystemConfig {
  masterNotificationsEnabled: boolean;
  enableNavbarBellDropdown: boolean;
  enableDashboardFeedCard: boolean;
  enableTopStickyBanner: boolean;
  enableBrowserPushAlerts: boolean;
  maxDropdownItems: number;
  respectStudentDailyReminderOptOut: boolean;
  automatedRules: AutomatedNotificationRule[];
  updatedAt?: string;
}

export interface NotificationCampaignRecord {
  id: string;
  title: string;
  message: string;
  badge: string;
  tone: NotificationTone;
  category: string;
  priority: NotificationPriority;
  channels: NotificationChannels;
  audienceType:
    | 'ALL_STUDENTS'
    | 'COURSE_CATEGORY'
    | 'TARGET_TRACK'
    | 'LEAGUE_TIER'
    | 'SPECIFIC_USERS'
    | 'INACTIVE_TODAY';
  audienceValue: string;
  audienceUserIds: string[];
  actionLabel: string;
  actionTarget: string;
  pinned: boolean;
  dismissible: boolean;
  status: 'ACTIVE' | 'DRAFT' | 'SCHEDULED' | 'PAUSED' | 'ARCHIVED';
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  metrics: {
    targetReach: number;
    readCount: number;
    clickCount: number;
    dismissCount: number;
  };
}

export interface AdminNotificationStudentTarget {
  id: string;
  displayName: string;
  email: string;
  targetTrack: string;
  leagueTier: string;
  completedToday: boolean;
  dailyReminder: boolean;
}

export interface AdminNotificationsOverview {
  config: NotificationSystemConfig;
  campaigns: NotificationCampaignRecord[];
  students: AdminNotificationStudentTarget[];
  categories: Array<{ id: string; title: string; countryCode: string }>;
  summary: {
    totalStudents: number;
    activeCampaigns: number;
    enabledAutomatedRules: number;
    totalAutomatedRules: number;
    totalReads: number;
    totalClicks: number;
    totalDismissals: number;
  };
}

export interface StudentNotificationItem {
  id: string;
  source: 'CAMPAIGN' | 'AUTOMATED';
  category: string;
  title: string;
  description: string;
  badge: string;
  tone: NotificationTone;
  priority: NotificationPriority;
  channels: NotificationChannels;
  actionLabel: string;
  actionTarget: string;
  pinned: boolean;
  dismissible: boolean;
  isRead: boolean;
  isDismissed: boolean;
  createdAt: string;
}

export interface StudentNotificationsFeed {
  enabled: boolean;
  channels: {
    navbarDropdown: boolean;
    dashboardCard: boolean;
    topBanner: boolean;
    browserPush: boolean;
  };
  unreadCount: number;
  dismissedCount: number;
  dropdownItems: StudentNotificationItem[];
  dashboardItems: StudentNotificationItem[];
  bannerItems: StudentNotificationItem[];
}

export const EMPTY_STUDENT_NOTIFICATIONS_FEED: StudentNotificationsFeed = {
  enabled: true,
  channels: {
    navbarDropdown: true,
    dashboardCard: true,
    topBanner: true,
    browserPush: false,
  },
  unreadCount: 0,
  dismissedCount: 0,
  dropdownItems: [],
  dashboardItems: [],
  bannerItems: [],
};

const NOTIFICATIONS_SYNC_EVENT = 'knowmili:notifications-updated';

export function emitNotificationsUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_SYNC_EVENT));
  }
}

export function subscribeNotificationsUpdated(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(NOTIFICATIONS_SYNC_EVENT, listener);
  return () => {
    window.removeEventListener(NOTIFICATIONS_SYNC_EVENT, listener);
  };
}

export function getToneBadgeClasses(tone: NotificationTone): string {
  switch (tone) {
    case 'lime':
      return 'bg-[#ADFF2F] text-black';
    case 'orange':
      return 'bg-orange-100 text-orange-800';
    case 'rose':
      return 'bg-rose-100 text-rose-700';
    case 'sky':
      return 'bg-sky-100 text-sky-800';
    case 'purple':
      return 'bg-purple-100 text-purple-800';
    case 'neutral':
    default:
      return 'bg-neutral-100 text-neutral-700';
  }
}

export function getToneBannerClasses(tone: NotificationTone): string {
  switch (tone) {
    case 'lime':
      return 'border-[#ADFF2F] bg-[#F6FDE8] text-black';
    case 'orange':
      return 'border-orange-200 bg-orange-50 text-orange-950';
    case 'rose':
      return 'border-rose-200 bg-rose-50 text-rose-950';
    case 'sky':
      return 'border-sky-200 bg-sky-50 text-sky-950';
    case 'purple':
      return 'border-purple-200 bg-purple-50 text-purple-950';
    case 'neutral':
    default:
      return 'border-neutral-200 bg-neutral-900 text-white';
  }
}

export function resolveNotificationDestination(
  actionTarget: string,
  uid: string,
):
  | { kind: 'modal'; modal: 'STREAK_MODAL' | 'HEARTS_MODAL' }
  | { kind: 'route'; to: string } {
  const clean = (actionTarget || 'COURSES').trim();
  const upper = clean.toUpperCase();

  if (upper === 'STREAK_MODAL') {
    return { kind: 'modal', modal: 'STREAK_MODAL' };
  }
  if (upper === 'HEARTS_MODAL') {
    return { kind: 'modal', modal: 'HEARTS_MODAL' };
  }
  if (upper === 'PRACTICE') {
    return { kind: 'route', to: `/${uid}/dashboard/practice` };
  }
  if (upper === 'GUIDE') {
    return { kind: 'route', to: `/${uid}/dashboard/guide` };
  }
  if (upper === 'COURSES') {
    return { kind: 'route', to: `/${uid}/dashboard/courses` };
  }
  if (upper === 'LEADERBOARDS') {
    return { kind: 'route', to: `/${uid}/dashboard/leaderboards` };
  }
  if (upper === 'MOCKS') {
    return { kind: 'route', to: `/${uid}/dashboard/mocks` };
  }
  if (upper === 'THEORY') {
    return { kind: 'route', to: `/${uid}/dashboard/theory` };
  }
  if (upper === 'VOCABULARY') {
    return { kind: 'route', to: `/${uid}/dashboard/vocabulary` };
  }
  if (upper === 'KANJI') {
    return { kind: 'route', to: `/${uid}/dashboard/kanji` };
  }
  if (upper === 'SETTINGS') {
    return { kind: 'route', to: `/${uid}/dashboard/settings` };
  }
  if (clean.startsWith('/')) {
    return { kind: 'route', to: clean.replace(':userId', uid).replace(':uid', uid) };
  }
  return { kind: 'route', to: `/${uid}/dashboard/courses` };
}

export function useStudentNotifications(userId?: string) {
  const [feed, setFeed] = useState<StudentNotificationsFeed>(EMPTY_STUDENT_NOTIFICATIONS_FEED);
  const [loading, setLoading] = useState(false);

  const refreshNotifications = useCallback(async () => {
    if (!userId || userId === 'userID' || typeof fetch !== 'function') {
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${env.VITE_API_BASE_URL}/catalog/notifications?userId=${encodeURIComponent(userId)}`,
        { cache: 'no-store' },
      );
      if (res.ok) {
        const data = (await res.json()) as StudentNotificationsFeed;
        setFeed(data);
      }
    } catch {
      // keep existing state when offline or inside unit tests
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    const unsub = subscribeNotificationsUpdated(() => {
      void refreshNotifications();
    });
    return unsub;
  }, [refreshNotifications]);

  const mutateNotificationState = useCallback(
    async (payload: {
      action:
        | 'MARK_READ'
        | 'MARK_ALL_READ'
        | 'DISMISS'
        | 'CLEAR_ALL'
        | 'RESTORE_DISMISSED'
        | 'CLICK';
      notificationId?: string;
      notificationIds?: string[];
    }) => {
      if (!userId || userId === 'userID' || typeof fetch !== 'function') {
        return;
      }
      try {
        const res = await fetch(`${env.VITE_API_BASE_URL}/catalog/notifications/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            ...payload,
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as StudentNotificationsFeed;
          setFeed(updated);
          emitNotificationsUpdated();
        }
      } catch {
        // ignore network errors
      }
    },
    [userId],
  );

  return {
    feed,
    loading,
    refreshNotifications,
    markRead: (notificationId: string) =>
      mutateNotificationState({ action: 'MARK_READ', notificationId }),
    recordClick: (notificationId: string) =>
      mutateNotificationState({ action: 'CLICK', notificationId }),
    markAllRead: (notificationIds: string[]) =>
      mutateNotificationState({ action: 'MARK_ALL_READ', notificationIds }),
    dismissOne: (notificationId: string) =>
      mutateNotificationState({ action: 'DISMISS', notificationId }),
    clearAll: (notificationIds: string[]) =>
      mutateNotificationState({ action: 'CLEAR_ALL', notificationIds }),
    restoreDismissed: () => mutateNotificationState({ action: 'RESTORE_DISMISSED' }),
  };
}
