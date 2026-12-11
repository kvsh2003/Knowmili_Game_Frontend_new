import { createBrowserRouter } from 'react-router-dom';
import { StudentLayout } from '@/layouts/StudentLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StudentHomePage } from '@/features/student-dashboard/StudentHomePage';
import { CoursesPage } from '@/features/courses/CoursesPage';
import { DynamicCategoryPage } from '@/features/courses/DynamicCategoryPage';
import { StudentExamPage } from '@/features/courses/StudentExamPage';
import { StudentAlphabetPracticePage } from '@/features/courses/StudentAlphabetPracticePage';
import { StudentAlphabetLessonPage } from '@/features/courses/StudentAlphabetLessonPage';
import { StudentReadingPracticePage } from '@/features/courses/StudentReadingPracticePage';
import { StudentTheoryLessonPage } from '@/features/courses/StudentTheoryLessonPage';
import { UserDashboardPage } from '@/features/student-dashboard/UserDashboardPage';
import { UserDashboardSectionPage } from '@/features/student-dashboard/UserDashboardSectionPage';
import { StudentTheoryLibraryPage } from '@/features/student-dashboard/StudentTheoryLibraryPage';
import { StudentVocabularyBankPage } from '@/features/student-dashboard/StudentVocabularyBankPage';
import { StudentKanjiBankPage } from '@/features/student-dashboard/StudentKanjiBankPage';
import { StudentLeaderboardsPage } from '@/features/student-dashboard/StudentLeaderboardsPage';
import { UserSettingsPage } from '@/features/student-dashboard/UserSettingsPage';
import { TeacherDashboardPage } from '@/features/teacher-dashboard/TeacherDashboardPage';
import { GamePlayerPage } from '@/features/game-player/GamePlayerPage';
import { LearningGuidePage } from '@/features/learning-guide/LearningGuidePage';
import { GamifiedGuideDashboardPage } from '@/features/learning-guide/GamifiedGuideDashboardPage';
import { AdminHomePage } from '@/features/admin-dashboard/AdminHomePage';
import { AdminSectionWorkspace } from '@/features/admin-dashboard/AdminSectionWorkspace';
import { AdminCoursesPage } from '@/features/admin-courses/AdminCoursesPage';
import { AdminCountriesPage } from '@/features/admin-courses/AdminCountriesPage';
import { AdminAlphabetPracticePage } from '@/features/admin-courses/AdminAlphabetPracticePage';
import { AdminAlphabetLessonArrangerPage } from '@/features/admin-courses/AdminAlphabetLessonArrangerPage';
import { AdminReadingPracticePage } from '@/features/admin-courses/AdminReadingPracticePage';
import { AdminCourseCategoriesPage } from '@/features/admin-courses/AdminCourseCategoriesPage';
import { AdminCourseLevelsPage } from '@/features/admin-courses/AdminCourseLevelsPage';
import { AdminExamManagementPage } from '@/features/admin-courses/AdminExamManagementPage';
import { AdminCourseTheoryManagementPage } from '@/features/admin-courses/AdminCourseTheoryManagementPage';
import { AdminAllLearningPathsPage } from '@/features/admin-learning-paths/AdminAllLearningPathsPage';
import { AdminCreateLearningPathPage } from '@/features/admin-learning-paths/AdminCreateLearningPathPage';
import { AdminLearningPathOrganizerPage } from '@/features/admin-learning-paths/AdminLearningPathOrganizerPage';
import { AdminPathTemplatesPage } from '@/features/admin-learning-paths/AdminPathTemplatesPage';
import { AdminStudentsPage } from '@/features/admin-users/AdminStudentsPage';
import { AdminEnrollmentsPage } from '@/features/admin-users/AdminEnrollmentsPage';
import { AdminStaffPage } from '@/features/admin-users/AdminStaffPage';
import { AdminStaffInvitationsPage } from '@/features/admin-users/AdminStaffInvitationsPage';
import { AdminRolesPermissionsPage } from '@/features/admin-users/AdminRolesPermissionsPage';
import { AdminTheoryPage } from '@/features/admin-theory/AdminTheoryPage';
import { AdminTheoryEditorPage } from '@/features/admin-theory/AdminTheoryEditorPage';
import { AdminVocabularyBankPage } from '@/features/admin-vocabulary/AdminVocabularyBankPage';
import { AdminKanjiBankPage } from '@/features/admin-kanji/AdminKanjiBankPage';
import { AdminAlphabetBankPage } from '@/features/admin-alphabet-bank/AdminAlphabetBankPage';
import { AdminTranslationsPage } from '@/features/admin-translations/AdminTranslationsPage';
import { AdminMediaPage } from '@/features/admin-media/AdminMediaPage';
import { AdminGameStudioPage } from '@/features/admin-game-studio/AdminGameStudioPage';
import { AdminEconomyConfigPage } from '@/features/admin-game-studio/AdminEconomyConfigPage';
import { AdminWrongAnswerConfigPage } from '@/features/admin-game-studio/AdminWrongAnswerConfigPage';
import { AdminLeaderboardsPage } from '@/features/admin-game-studio/AdminLeaderboardsPage';
import { AdminNotificationCenterPage } from '@/features/admin-notifications/AdminNotificationCenterPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StudentLayout />,
    children: [
      { index: true, element: <StudentHomePage /> },
      { path: 'courses', element: <CoursesPage /> },
      { path: ':userId/courses', element: <CoursesPage /> },
      { path: 'learning-guide', element: <LearningGuidePage /> },
      { path: ':userId/learning-guide', element: <LearningGuidePage /> },
      { path: 'theory', element: <StudentTheoryLibraryPage /> },
      { path: ':userId/theory', element: <StudentTheoryLibraryPage /> },
      { path: 'exam/:subCategoryId', element: <StudentExamPage /> },
      { path: ':userId/exam/:subCategoryId', element: <StudentExamPage /> },
      { path: 'foundation/alphabet/:practiceId', element: <StudentAlphabetPracticePage /> },
      { path: ':userId/foundation/alphabet/:practiceId', element: <StudentAlphabetPracticePage /> },
      {
        path: 'foundation/alphabet/:practiceId/lesson/:characterId',
        element: <StudentAlphabetLessonPage />,
      },
      {
        path: ':userId/foundation/alphabet/:practiceId/lesson/:characterId',
        element: <StudentAlphabetLessonPage />,
      },
      {
        path: 'foundation/reading/:readingId',
        element: <StudentReadingPracticePage />,
      },
      {
        path: ':userId/foundation/reading/:readingId',
        element: <StudentReadingPracticePage />,
      },
      {
        path: 'foundation/theory/:theoryId',
        element: <StudentTheoryLessonPage />,
      },
      {
        path: ':userId/foundation/theory/:theoryId',
        element: <StudentTheoryLessonPage />,
      },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: '*', element: <DynamicCategoryPage /> },
    ],
  },
  {
    path: '/teacher/dashboard',
    element: <TeacherDashboardPage />,
  },
  {
    path: '/dashboard',
    element: <DashboardLayout />,
    children: [{ index: true, element: <UserDashboardPage /> }],
  },
  {
    path: '/:userId/dashboard',
    element: <DashboardLayout />,
    children: [
      { index: true, element: <UserDashboardPage /> },
      { path: 'courses', element: <UserDashboardSectionPage section="courses" /> },
      { path: 'practice', element: <UserDashboardSectionPage section="practice" /> },
      { path: 'guide', element: <GamifiedGuideDashboardPage /> },
      { path: 'theory', element: <StudentTheoryLibraryPage /> },
      { path: 'vocabulary', element: <StudentVocabularyBankPage /> },
      { path: 'kanji', element: <StudentKanjiBankPage /> },
      { path: 'mocks', element: <UserDashboardSectionPage section="mocks" /> },
      { path: 'leaderboards', element: <StudentLeaderboardsPage /> },
      { path: 'progress', element: <UserDashboardSectionPage section="progress" /> },
      { path: 'bookmarks', element: <UserDashboardSectionPage section="bookmarks" /> },
      { path: 'achievements', element: <UserDashboardSectionPage section="achievements" /> },
      { path: 'settings', element: <UserSettingsPage /> },
      { path: 'help', element: <UserDashboardSectionPage section="help" /> },
    ],
  },
  {
    path: '/guide',
    element: <DashboardLayout />,
    children: [{ index: true, element: <LearningGuidePage /> }],
  },
  {
    path: '/play/:lessonId',
    element: <GamePlayerPage />,
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      // Overview
      { index: true, element: <AdminHomePage /> },
      { path: 'dashboard', element: <AdminHomePage /> },
      {
        path: 'recent-activities',
        element: (
          <AdminSectionWorkspace
            group="Overview"
            title="Recent Activities"
            description="Real-time stream of content edits, course publications, and staff actions."
            capabilities={[
              'Course & curriculum audit events',
              'Question creation & review transitions',
              'Game sequence updates',
            ]}
            primaryAction={{ label: 'Back to Platform Overview', to: '/admin/dashboard' }}
          />
        ),
      },
      {
        path: 'quick-actions',
        element: (
          <AdminSectionWorkspace
            group="Overview"
            title="Quick Actions"
            description="Jump directly into creating courses, questions, theory lessons, or game sequences."
            capabilities={[
              'Create Database-Driven Course',
              'Open 3-Area Dynamic Question Builder',
              'Open Block-Based Theory Editor',
              'Launch Game Studio Sequence Builder',
            ]}
            primaryAction={{ label: 'Create New Course', to: '/admin/all-courses' }}
          />
        ),
      },
      {
        path: 'learning-analytics',
        element: (
          <AdminSectionWorkspace
            group="Analytics"
            title="Learning Analytics"
            description="Track daily & weekly learning engagement, lesson completion, and retention."
            capabilities={[
              'Daily & weekly active study time',
              'Lesson completion funnels',
              'Spaced repetition retention',
            ]}
          />
        ),
      },
      {
        path: 'student-analytics',
        element: (
          <AdminSectionWorkspace
            group="Analytics"
            title="Student Analytics"
            description="Monitor student enrollment trends, streak distribution, and cohort growth."
            capabilities={[
              'Enrollment by country & track',
              'Active streak distribution',
              'At-risk learner signals',
            ]}
          />
        ),
      },
      {
        path: 'content-analytics',
        element: (
          <AdminSectionWorkspace
            group="Analytics"
            title="Content Analytics"
            description="Analyze question accuracy, frequently missed items, and theory helpfulness."
            capabilities={[
              'Question accuracy rates',
              'Frequently incorrect questions',
              'Translation coverage metrics',
            ]}
          />
        ),
      },
      {
        path: 'course-analytics',
        element: (
          <AdminSectionWorkspace
            group="Analytics"
            title="Course Analytics"
            description="Compare popularity, completion, and pass readiness across JLPT, JFT-Basic, and SSW."
            capabilities={[
              'Course popularity ranking',
              'Subject mastery heatmaps',
              'Mock exam readiness',
            ]}
          />
        ),
      },

      // Academic Management — Course Management
      { path: 'all-courses', element: <AdminCoursesPage /> },
      { path: 'courses', element: <AdminCoursesPage /> },
      { path: 'country-management', element: <AdminCountriesPage /> },
      { path: 'countries', element: <AdminCountriesPage /> },
      { path: 'foundation/alphabet-practice', element: <AdminAlphabetPracticePage /> },
      { path: 'alphabet-practice', element: <AdminAlphabetPracticePage /> },
      {
        path: 'foundation/alphabet-lesson-arranger',
        element: <AdminAlphabetLessonArrangerPage />,
      },
      { path: 'alphabet-lesson-arranger', element: <AdminAlphabetLessonArrangerPage /> },
      { path: 'foundation/reading-practice', element: <AdminReadingPracticePage /> },
      { path: 'reading-practice', element: <AdminReadingPracticePage /> },
      { path: 'course-categories', element: <AdminCourseCategoriesPage /> },
      { path: 'course-levels', element: <AdminCourseLevelsPage /> },
      { path: 'exam-management', element: <AdminExamManagementPage /> },
      { path: 'theory-management', element: <AdminCourseTheoryManagementPage /> },

      // Academic Management — Learning Path Builder
      { path: 'all-learning-paths', element: <AdminAllLearningPathsPage /> },
      { path: 'create-learning-path', element: <AdminCreateLearningPathPage /> },
      { path: 'learning-path-organizer', element: <AdminLearningPathOrganizerPage /> },
      { path: 'path-templates', element: <AdminPathTemplatesPage /> },

      // Content Management — Theory Library
      { path: 'all-theory', element: <AdminTheoryPage /> },
      { path: 'theory', element: <AdminTheoryPage /> },
      { path: 'theory/create', element: <AdminTheoryEditorPage /> },
      { path: 'learning-guide', element: <LearningGuidePage /> },

      // Content Management — Knowledge Bank
      { path: 'vocabulary-bank', element: <AdminVocabularyBankPage /> },
      { path: 'kanji-bank', element: <AdminKanjiBankPage /> },
      { path: 'alphabet-bank', element: <AdminAlphabetBankPage /> },

      // Content Management — Translation Center
      { path: 'all-translations', element: <AdminTranslationsPage initialView="all" /> },
      { path: 'translations', element: <AdminTranslationsPage initialView="all" /> },
      { path: 'missing-translations', element: <AdminTranslationsPage initialView="missing" /> },
      { path: 'language-coverage', element: <AdminTranslationsPage initialView="coverage" /> },

      // Content Management — Media Library
      { path: 'all-media-assets', element: <AdminMediaPage initialFilter="all" /> },
      { path: 'media', element: <AdminMediaPage initialFilter="all" /> },
      { path: 'images-diagrams', element: <AdminMediaPage initialFilter="image" /> },
      { path: 'audio-video', element: <AdminMediaPage initialFilter="audio" /> },

      // Game Management
      {
        path: 'lesson-sequence-builder',
        element: <AdminGameStudioPage sectionTitle="Lesson Sequence Builder" />,
      },
      {
        path: 'game-studio',
        element: <AdminGameStudioPage sectionTitle="Lesson Sequence Builder" />,
      },
      { path: 'all-games', element: <AdminGameStudioPage sectionTitle="All Games" /> },
      { path: 'game-preview', element: <AdminGameStudioPage sectionTitle="Game Preview" /> },
      {
        path: 'wrong-answer-behavior',
        element: <AdminWrongAnswerConfigPage />,
      },
      {
        path: 'xp-hearts-streaks',
        element: <AdminEconomyConfigPage />,
      },
      {
        path: 'daily-weekly-challenges',
        element: (
          <AdminSectionWorkspace
            group="Challenges & Rewards"
            title="Daily & Weekly Challenges"
            description="Configure daily XP goals, weekly quests, and bonus reward chests."
            capabilities={[
              'Daily practice targets',
              'Weekly streak bonuses',
              'Track-specific quests',
            ]}
          />
        ),
      },
      {
        path: 'achievements-badges',
        element: (
          <AdminSectionWorkspace
            group="Challenges & Rewards"
            title="Achievements & Badges"
            description="Define milestone badges, criteria JSON rules, and XP bonuses."
            capabilities={[
              'Milestone badge criteria',
              'XP bonus transactions',
              'Student profile showcase',
            ]}
          />
        ),
      },
      {
        path: 'leaderboards',
        element: <AdminLeaderboardsPage />,
      },

      // Exam Management — Certificates
      {
        path: 'certificate-templates',
        element: (
          <AdminSectionWorkspace
            group="Certificates"
            title="Certificate Templates"
            description="Design completion certificates for courses and mock exam milestones."
            capabilities={[
              'Custom branding & signatures',
              'QR verification codes',
              'Multilingual templates',
            ]}
          />
        ),
      },
      {
        path: 'issued-certificates',
        element: (
          <AdminSectionWorkspace
            group="Certificates"
            title="Issued Certificates"
            description="Search, verify, and audit certificates issued to students."
            capabilities={[
              'Certificate ID lookup',
              'Revocation & re-issue',
              'Export verification log',
            ]}
          />
        ),
      },

      // Content Publishing
      {
        path: 'pending-review',
        element: (
          <AdminSectionWorkspace
            group="Content Publishing"
            title="Pending Review"
            description="Review content submitted by Content Creators before approval and publishing."
            capabilities={[
              'Side-by-side diff inspection',
              'Approve or request revision',
              'Reviewer assignment',
            ]}
          />
        ),
      },
      {
        path: 'approved-content',
        element: (
          <AdminSectionWorkspace
            group="Content Publishing"
            title="Approved Content"
            description="Content approved by reviewers and ready for scheduled or immediate release."
            capabilities={[
              'Publish immutable snapshot',
              'Schedule release window',
              'Pre-publish validation',
            ]}
          />
        ),
      },
      {
        path: 'published-content',
        element: (
          <AdminSectionWorkspace
            group="Publishing Center"
            title="Published Content"
            description="Active immutable content versions currently served to student game sessions."
            capabilities={[
              'Immutable version snapshots',
              'Active session pinning',
              'Archive retired versions',
            ]}
          />
        ),
      },
      {
        path: 'version-history',
        element: (
          <AdminSectionWorkspace
            group="Publishing Center"
            title="Version History & Rollback"
            description="Inspect historical content versions and safely roll back if needed."
            capabilities={[
              'Version timeline comparison',
              'One-click rollback',
              'Audit trail tracking',
            ]}
          />
        ),
      },

      // User Management
      { path: 'all-students', element: <AdminStudentsPage /> },
      { path: 'enrollments-progress', element: <AdminEnrollmentsPage /> },
      { path: 'administrators-creators', element: <AdminStaffPage /> },
      { path: 'staff-invitations', element: <AdminStaffInvitationsPage /> },
      { path: 'roles-permissions', element: <AdminRolesPermissionsPage /> },

      // Website Management
      {
        path: 'homepage-builder',
        element: (
          <AdminSectionWorkspace
            group="Website CMS"
            title="Homepage Builder"
            description="Manage hero banners, featured courses, featured SSW industries, and announcements."
            capabilities={['Hero copy & CTAs', 'Featured tracks ordering', 'FAQ & testimonials']}
          />
        ),
      },
      {
        path: 'seo-footer',
        element: (
          <AdminSectionWorkspace
            group="Website CMS"
            title="SEO & Footer"
            description="Configure page metadata, OpenGraph tags, and public footer navigation."
            capabilities={[
              'Meta titles & descriptions',
              'Sitemap & canonical URLs',
              'Footer link groups',
            ]}
          />
        ),
      },
      {
        path: 'all-announcements',
        element: <AdminNotificationCenterPage />,
      },
      {
        path: 'subscription-plans',
        element: (
          <AdminSectionWorkspace
            group="Subscriptions"
            title="Subscription Plans"
            description="Configure free vs. premium course access rules, plans, and payment records."
            capabilities={[
              'Plan tiers & pricing',
              'Course access rules',
              'Active subscription ledger',
            ]}
          />
        ),
      },

      // Administration
      {
        path: 'reports',
        element: (
          <AdminSectionWorkspace
            group="Reports"
            title="Student & Course Reports"
            description="Generate and export CSV/PDF reports for students, courses, questions, and exams."
            capabilities={[
              'Student progress exports',
              'Question performance reports',
              'Export history',
            ]}
          />
        ),
      },
      {
        path: 'notifications',
        element: <AdminNotificationCenterPage />,
      },
      {
        path: 'audit-logs',
        element: (
          <AdminSectionWorkspace
            group="Audit Logs"
            title="Administrator Activity"
            description="Immutable audit trail of administrative actions, content changes, and security events."
            capabilities={[
              'Actor, action & diff JSON',
              'IP & timestamp tracking',
              'Security event filtering',
            ]}
          />
        ),
      },
      {
        path: 'system-settings',
        element: (
          <AdminSectionWorkspace
            group="System Settings"
            title="General, Storage & Health"
            description="Configure branding, supported languages, S3 storage, rate limits, and service health."
            capabilities={[
              'MongoDB & PostgreSQL health',
              'Redis & BullMQ queue status',
              'S3 bucket configuration',
            ]}
          />
        ),
      },
    ],
  },
]);
