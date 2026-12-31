import type { LucideIcon } from 'lucide-react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CreditCard,
  FileBarChart,
  FileCheck2,
  Gamepad2,
  Globe,
  Image,
  Languages,
  LayoutDashboard,
  Megaphone,
  Route,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trophy,
  UploadCloud,
  UserCheck,
  Users,
  Workflow,
} from 'lucide-react';

export interface AdminNavChild {
  id?: string;
  label: string;
  to?: string;
  planned?: boolean;
  children?: AdminNavChild[];
}

export interface AdminNavGroupItem {
  id: string;
  label: string;
  Icon: LucideIcon;
  to?: string;
  planned?: boolean;
  children: AdminNavChild[];
}

export interface AdminNavSection {
  section: string;
  items: AdminNavGroupItem[];
}

export const ADMIN_NAV_SECTIONS: AdminNavSection[] = [
  {
    section: 'OVERVIEW',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        Icon: LayoutDashboard,
        children: [
          { label: 'Platform Overview', to: '/admin/dashboard' },
          { label: 'Recent Activities', to: '/admin/recent-activities' },
          { label: 'User Management', to: '/admin/user-management' },
          { label: 'Quick Actions', to: '/admin/quick-actions' },
        ],
      },
      {
        id: 'analytics',
        label: 'Analytics',
        Icon: BarChart3,
        children: [
          { label: 'Learning Analytics', to: '/admin/learning-analytics' },
          { label: 'Student Analytics', to: '/admin/student-analytics' },
          { label: 'Content Analytics', to: '/admin/content-analytics' },
          { label: 'Course Analytics', to: '/admin/course-analytics' },
        ],
      },
    ],
  },
  {
    section: 'ACADEMIC MANAGEMENT',
    items: [
      {
        id: 'course-management',
        label: 'Course Management',
        Icon: Globe,
        children: [
          { label: 'All Courses', to: '/admin/all-courses' },
          { label: 'Country Management', to: '/admin/country-management' },
          { label: 'Course Categories', to: '/admin/course-categories' },
          {
            id: 'foundation-level-management',
            label: 'Foundation Level Management',
            children: [
              { label: 'Alphabet Practice', to: '/admin/foundation/alphabet-practice' },
              {
                label: 'Alphabet Lesson Arranger',
                to: '/admin/foundation/alphabet-lesson-arranger',
              },
              { label: 'Reading Practice', to: '/admin/foundation/reading-practice' },
            ],
          },
          { label: 'Course Levels / Sub-Categories', to: '/admin/course-levels' },
          { label: 'Paid Course Duration Management', to: '/admin/course-duration-management' },
          { label: 'Exam Management', to: '/admin/exam-management' },
          { label: 'Practice Management', to: '/admin/practice-management' },
          { label: 'Course Content Management', to: '/admin/course-content-management' },
          { label: 'Explore Menu', to: '/admin/explore-menu' },
        ],
      },
      {
        id: 'learning-paths',
        label: 'Learning Path Builder',
        Icon: Route,
        children: [
          { label: 'All Learning Paths', to: '/admin/all-learning-paths' },
          { label: 'Create Learning Path', to: '/admin/create-learning-path' },
          { label: 'Learning Path Organizer', to: '/admin/learning-path-organizer' },
          { label: 'Path Templates', to: '/admin/path-templates' },
        ],
      },
    ],
  },
  {
    section: 'CONTENT MANAGEMENT',
    items: [
      {
        id: 'theory-library',
        label: 'Theory Library',
        Icon: BookOpen,
        children: [
          { label: 'All Theory', to: '/admin/all-theory' },
          { label: 'Create Theory', to: '/admin/theory/create' },
        ],
      },
      {
        id: 'knowledge-bank',
        label: 'Knowledge Bank',
        Icon: Sparkles,
        children: [
          { label: 'Vocabulary Bank', to: '/admin/vocabulary-bank' },
          { label: 'Kanji Bank', to: '/admin/kanji-bank' },
          { label: 'Alphabet Bank', to: '/admin/alphabet-bank' },
        ],
      },
      {
        id: 'translation-center',
        label: 'Translation Center',
        Icon: Languages,
        children: [
          { label: 'All Translations', to: '/admin/all-translations' },
          { label: 'Missing Translations', to: '/admin/missing-translations' },
          { label: 'Language Coverage', to: '/admin/language-coverage' },
        ],
      },
      {
        id: 'media-library',
        label: 'Media Library',
        Icon: Image,
        children: [
          { label: 'All Media Assets', to: '/admin/all-media-assets' },
          { label: 'Images & Diagrams', to: '/admin/images-diagrams' },
          { label: 'Audio & Video', to: '/admin/audio-video' },
        ],
      },
    ],
  },
  {
    section: 'GAME MANAGEMENT',
    items: [
      {
        id: 'game-studio',
        label: 'Game Studio',
        Icon: Gamepad2,
        children: [
          { label: 'Lesson Sequence Builder', to: '/admin/lesson-sequence-builder' },
          { label: 'All Games', to: '/admin/all-games' },
          { label: 'Game Preview', to: '/admin/game-preview' },
        ],
      },
      {
        id: 'direct-marketing',
        label: 'Direct Marketing',
        Icon: Sparkles,
        children: [{ label: 'Direct Marketing', to: '/admin/direct-marketing' }],
      },
      {
        id: 'game-config',
        label: 'Game Configuration',
        Icon: Sliders,
        children: [
          { label: 'Wrong Answer Behavior', to: '/admin/wrong-answer-behavior' },
          { label: 'XP, Hearts & Streaks', to: '/admin/xp-hearts-streaks' },
          { label: 'Shop', to: '/admin/shop' },
        ],
      },
      {
        id: 'challenges-rewards',
        label: 'Challenges & Rewards',
        Icon: Trophy,
        children: [
          { label: 'Daily & Weekly Challenges', to: '/admin/daily-weekly-challenges' },
          { label: 'Achievements & Badges', to: '/admin/achievements-badges' },
          { label: 'Leaderboards', to: '/admin/leaderboards' },
        ],
      },
    ],
  },
  {
    section: 'EXAM MANAGEMENT',
    items: [
      {
        id: 'public-exam-management',
        label: 'Public Exam Management',
        Icon: FileCheck2,
        children: [
          {
            label: 'Exam Merge Order',
            to: '/admin/public-exam-management',
          },
          {
            id: 'public-level-exam',
            label: 'Level Exam',
            children: [
              { label: 'Vocabulary papers', to: '/admin/public-exam-management/level-exam/vocabulary-papers' },
              { label: 'Grammar papers', to: '/admin/public-exam-management/level-exam/grammar-papers' },
              { label: 'Reading papers', to: '/admin/public-exam-management/level-exam/reading-papers' },
              { label: 'Listening papers', to: '/admin/public-exam-management/level-exam/listening-papers' },
              { label: 'Spoken Exam', to: '/admin/public-exam-management/level-exam/spoken-exam' },
              { label: 'MCQ Exam', to: '/admin/public-exam-management/level-exam/mcq-exam' },
              { label: 'Writing exams', to: '/admin/public-exam-management/level-exam/writing-exams' },
            ],
          },
          {
            id: 'public-mock-exam',
            label: 'Mock Exam',
            children: [
              { label: 'Vocabulary papers', to: '/admin/public-exam-management/mock-exam/vocabulary-papers' },
              { label: 'Grammar papers', to: '/admin/public-exam-management/mock-exam/grammar-papers' },
              { label: 'Reading papers', to: '/admin/public-exam-management/mock-exam/reading-papers' },
              { label: 'Listening papers', to: '/admin/public-exam-management/mock-exam/listening-papers' },
              { label: 'Spoken Exam', to: '/admin/public-exam-management/mock-exam/spoken-exam' },
              { label: 'MCQ Exam', to: '/admin/public-exam-management/mock-exam/mcq-exam' },
              { label: 'Writing exams', to: '/admin/public-exam-management/mock-exam/writing-exams' },
            ],
          },
          {
            id: 'public-full-exam',
            label: 'Full Exam',
            children: [
              { label: 'Vocabulary papers', to: '/admin/public-exam-management/full-exam/vocabulary-papers' },
              { label: 'Grammar papers', to: '/admin/public-exam-management/full-exam/grammar-papers' },
              { label: 'Reading papers', to: '/admin/public-exam-management/full-exam/reading-papers' },
              { label: 'Listening papers', to: '/admin/public-exam-management/full-exam/listening-papers' },
              { label: 'Spoken Exam', to: '/admin/public-exam-management/full-exam/spoken-exam' },
              { label: 'MCQ Exam', to: '/admin/public-exam-management/full-exam/mcq-exam' },
              { label: 'Writing exams', to: '/admin/public-exam-management/full-exam/writing-exams' },
            ],
          },
        ],
      },
      {
        id: 'certificates',
        label: 'Certificates',
        Icon: Award,
        children: [
          { label: 'Certificate Templates', to: '/admin/certificate-templates' },
          { label: 'Issued Certificates', to: '/admin/issued-certificates' },
        ],
      },
    ],
  },
  {
    section: 'CONTENT PUBLISHING',
    items: [
      {
        id: 'content-review',
        label: 'Content Review',
        Icon: FileCheck2,
        children: [
          { label: 'Pending Review', to: '/admin/pending-review' },
          { label: 'Approved Content', to: '/admin/approved-content' },
        ],
      },
      {
        id: 'publishing-center',
        label: 'Publishing Center',
        Icon: UploadCloud,
        children: [
          { label: 'Published Content', to: '/admin/published-content' },
          { label: 'Version History & Rollback', to: '/admin/version-history' },
        ],
      },
    ],
  },
  {
    section: 'USER MANAGEMENT',
    items: [
      {
        id: 'students',
        label: 'Students',
        Icon: Users,
        children: [
          { label: 'All Students', to: '/admin/all-students' },
          { label: 'Enrollments & Progress', to: '/admin/enrollments-progress' },
        ],
      },
      {
        id: 'staff',
        label: 'Staff & Teachers',
        Icon: UserCheck,
        children: [
          { label: 'Administrators & Creators', to: '/admin/administrators-creators' },
          { label: 'Staff Invitations', to: '/admin/staff-invitations' },
          { label: 'Teacher Verifications', to: '/admin/teacher-verifications' },
          { label: 'Teaching Contracts', to: '/admin/teaching-contracts' },
          { label: 'Commission & Refunds', to: '/admin/teacher-finances' },
          { label: 'Teacher Payouts', to: '/admin/teacher-payouts' },
          { label: 'Moderation & Disputes', to: '/admin/teacher-moderation' },
          { label: 'Ecosystem Audit Logs', to: '/admin/teacher-audit-logs' },
        ],
      },
      {
        id: 'rbac',
        label: 'Roles & Permissions',
        Icon: ShieldCheck,
        children: [{ label: 'Roles & Access Policies', to: '/admin/roles-permissions' }],
      },
    ],
  },
  {
    section: 'WEBSITE MANAGEMENT',
    items: [
      {
        id: 'website-cms',
        label: 'Website CMS',
        Icon: Workflow,
        children: [
          { label: 'Homepage Builder', to: '/admin/homepage-builder' },
          { label: 'SEO & Footer', to: '/admin/seo-footer' },
        ],
      },
      {
        id: 'announcements',
        label: 'Announcements',
        Icon: Megaphone,
        children: [{ label: 'All Announcements', to: '/admin/all-announcements' }],
      },
      {
        id: 'subscriptions',
        label: 'Subscriptions',
        Icon: CreditCard,
        children: [
          { label: 'Subscription Plans', to: '/admin/subscription-plans' },
          { label: 'Global Space Plans', to: '/admin/global-space-plans' },
          { label: 'Recycle Bin', to: '/admin/recycle-bin' },
        ],
      },
    ],
  },
  {
    section: 'MARKETING',
    items: [
      {
        id: 'marketing',
        label: 'Marketing',
        Icon: Megaphone,
        children: [
          { label: 'Ads Manager', to: '/admin/ads-manager' },
          { label: 'Email Marketing', to: '/admin/email-marketing' },
          { label: 'Social Media', to: '/admin/social-media' },
          { label: 'Prices & Discounts', to: '/admin/price-discounts' },
        ],
      },
    ],
  },
  {
    section: 'ADMINISTRATION',
    items: [
      {
        id: 'reports',
        label: 'Reports',
        Icon: FileBarChart,
        children: [{ label: 'Student & Course Reports', to: '/admin/reports' }],
      },
      {
        id: 'notifications',
        label: 'Notifications',
        Icon: Bell,
        children: [{ label: 'Notification Center', to: '/admin/notifications' }],
      },
      {
        id: 'audit-logs',
        label: 'Audit Logs',
        Icon: ShieldAlert,
        children: [{ label: 'Administrator Activity', to: '/admin/audit-logs' }],
      },
      {
        id: 'system-settings',
        label: 'System Settings',
        Icon: Settings,
        children: [{ label: 'Platform Settings', to: '/admin/system-settings' }],
      },
    ],
  },
];
