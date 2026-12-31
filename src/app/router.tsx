import { Suspense, lazy, type ReactNode } from 'react';
import { Navigate, createBrowserRouter } from 'react-router-dom';
import { StudentLayout } from '@/layouts/StudentLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import {
  TeacherDashboardSubrouteRedirect,
  TeacherLayout,
  TeacherRootGate,
} from '@/layouts/TeacherLayout';
import { StudentHomePage } from '@/features/student-dashboard/StudentHomePage';
import { CoursesPage } from '@/features/courses/CoursesPage';
import { ExploreCatalogPage } from '@/features/explore/ExploreCatalogPage';
import { SearchResultsPage } from '@/features/explore/SearchResultsPage';
import { CourseBuyPage } from '@/features/courses/CourseBuyPage';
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
import { AdminQuestionsPage } from '@/features/admin-questions/AdminQuestionsPage';
import { AdminQuestionBuilderPage } from '@/features/admin-questions/AdminQuestionBuilderPage';

const TeacherOverviewPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherOverviewPage').then((m) => ({
    default: m.TeacherOverviewPage,
  })),
);
const TeacherSubjectSetupPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherSubjectSetupPage').then((m) => ({
    default: m.TeacherSubjectSetupPage,
  })),
);
const TeacherOnboardingPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherOnboardingPage').then((m) => ({
    default: m.TeacherOnboardingPage,
  })),
);
const TeacherHireRequestsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherWorkspaceCatalogPages').then((m) => ({
    default: m.TeacherHireRequestsPage,
  })),
);
const TeacherCoursesPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherWorkspaceCatalogPages').then((m) => ({
    default: m.TeacherCoursesPage,
  })),
);
const TeacherPackagesPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherPackagesPage').then((m) => ({
    default: m.TeacherPackagesPage,
  })),
);
const TeacherStudentsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherStudentsAndWorkspacePage').then((m) => ({
    default: m.TeacherStudentsPage,
  })),
);
const IndividualStudentWorkspacePage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherStudentsAndWorkspacePage').then((m) => ({
    default: m.IndividualStudentWorkspacePage,
  })),
);
const TeacherLearningPlansPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherPlansClassesCalendarPages').then((m) => ({
    default: m.TeacherLearningPlansPage,
  })),
);
const TeacherLiveClassesPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherClassManagementPage').then((m) => ({
    default: m.TeacherClassManagementPage,
  })),
);
const TeacherCalendarPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherCalendarPage').then((m) => ({
    default: m.TeacherCalendarPage,
  })),
);
const TeacherAssignmentsPage = lazy(() =>
  import(
    '@/features/teacher-ecosystem/pages/TeacherAssignmentsMaterialsQuestionExamsPages'
  ).then((m) => ({ default: m.TeacherAssignmentsPage })),
);
const TeacherStudyMaterialsPage = lazy(() =>
  import(
    '@/features/teacher-ecosystem/pages/TeacherAssignmentsMaterialsQuestionExamsPages'
  ).then((m) => ({ default: m.TeacherStudyMaterialsPage })),
);
const TeacherAboutMePage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAboutMePage').then((m) => ({
    default: m.TeacherAboutMePage,
  })),
);
const TeacherQuestionBankPage = lazy(() =>
  import(
    '@/features/teacher-ecosystem/pages/TeacherAssignmentsMaterialsQuestionExamsPages'
  ).then((m) => ({ default: m.TeacherQuestionBankPage })),
);
const TeacherExamsPage = lazy(() =>
  import(
    '@/features/teacher-ecosystem/pages/TeacherAssignmentsMaterialsQuestionExamsPages'
  ).then((m) => ({ default: m.TeacherExamsPage })),
);
const TeacherTheoryLibraryPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherTheoryLibraryPage').then((m) => ({
    default: m.TeacherTheoryLibraryPage,
  })),
);
const TeacherFullExamManagementPage = lazy(() =>
  import('@/features/admin-courses/AdminPublicExamManagementPage').then((m) => ({
    default: function TeacherFullExamManagementPage() {
      return <m.AdminPublicExamManagementPage variant="teacher" />;
    },
  })),
);
const TeacherAnalyticsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAnalyticsAiCommsPages').then((m) => ({
    default: m.TeacherAnalyticsPage,
  })),
);
const TeacherProgressReportsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAnalyticsAiCommsPages').then((m) => ({
    default: m.TeacherProgressReportsPage,
  })),
);
const TeacherAiAssistantPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAnalyticsAiCommsPages').then((m) => ({
    default: m.TeacherAiAssistantPage,
  })),
);
const TeacherMessagesPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAnalyticsAiCommsPages').then((m) => ({
    default: m.TeacherMessagesPage,
  })),
);
const TeacherAnnouncementsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAnalyticsAiCommsPages').then((m) => ({
    default: m.TeacherAnnouncementsPage,
  })),
);
const TeacherNotificationsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherAnalyticsAiCommsPages').then((m) => ({
    default: m.TeacherNotificationsPage,
  })),
);
const TeacherFinancePage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherBusinessAndAccountPages').then((m) => ({
    default: m.TeacherFinancePage,
  })),
);
const TeacherReviewsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherBusinessAndAccountPages').then((m) => ({
    default: m.TeacherReviewsPage,
  })),
);
const TeacherAccountPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherBusinessAndAccountPages').then((m) => ({
    default: m.TeacherAccountPage,
  })),
);
const TeacherMarketplacePage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/StudentMarketplaceAndGuidedPages').then((m) => ({
    default: m.TeacherMarketplacePage,
  })),
);
const PublicTeacherProfilePage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/PublicTeacherProfilePage').then((m) => ({
    default: m.PublicTeacherProfilePage,
  })),
);
const TeacherHireCheckoutPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/TeacherHireCheckoutPage').then((m) => ({
    default: m.TeacherHireCheckoutPage,
  })),
);
const StudentMyTeachersPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/StudentMarketplaceAndGuidedPages').then((m) => ({
    default: m.StudentMyTeachersPage,
  })),
);
const StudentPersonalWorkspacePage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/StudentMarketplaceAndGuidedPages').then((m) => ({
    default: m.StudentPersonalWorkspacePage,
  })),
);
const AdminTeacherOperationsPage = lazy(() =>
  import('@/features/teacher-ecosystem/pages/AdminTeacherOperationsPage').then((m) => ({
    default: m.AdminTeacherOperationsPage,
  })),
);
const AllTeachersPage = lazy(() =>
  import('@/features/business/AllTeachersPage').then((m) => ({
    default: m.AllTeachersPage,
  })),
);

function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <div className="h-48 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-800" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
import { PlayRouteResolver } from '@/features/courses/PlayRouteResolver';
import { GamifiedGuideDashboardPage } from '@/features/learning-guide/GamifiedGuideDashboardPage';
import { StudentSkipExamPage } from '@/features/learning-guide/StudentSkipExamPage';
import { AdminHomePage } from '@/features/admin-dashboard/AdminHomePage';
import {
  AdminContentAnalyticsPage,
  AdminCourseAnalyticsPage,
  AdminLearningAnalyticsPage,
  AdminQuickActionsPage,
  AdminRecentActivitiesPage,
  AdminStudentAnalyticsPage,
} from '@/features/admin-dashboard/AdminLiveSections';
import { AdminStudentDetailPage } from '@/features/admin-dashboard/AdminStudentDetailPage';
import { AdminUserManagementPage } from '@/features/admin-users/AdminUserManagementPage';
import { AdminSystemSettingsPage } from '@/features/admin-dashboard/AdminSystemSettingsPage';
import {
  AdminAdsManagerPage,
  AdminEmailMarketingPage,
  AdminSocialMediaPage,
} from '@/features/admin-marketing/AdminMarketingPages';
import { AdminPriceDeskPage } from '@/features/admin-marketing/AdminPriceDeskPage';
import { AdminSectionWorkspace } from '@/features/admin-dashboard/AdminSectionWorkspace';
import { AdminCoursesPage } from '@/features/admin-courses/AdminCoursesPage';
import { AdminCountriesPage } from '@/features/admin-courses/AdminCountriesPage';
import { AdminAlphabetPracticePage } from '@/features/admin-courses/AdminAlphabetPracticePage';
import { AdminAlphabetLessonArrangerPage } from '@/features/admin-courses/AdminAlphabetLessonArrangerPage';
import { AdminReadingPracticePage } from '@/features/admin-courses/AdminReadingPracticePage';
import { AdminCourseCategoriesPage } from '@/features/admin-courses/AdminCourseCategoriesPage';
import { AdminCourseLevelsPage } from '@/features/admin-courses/AdminCourseLevelsPage';
import { AdminCourseDurationPage } from '@/features/admin-courses/AdminCourseDurationPage';
import { AdminExamManagementPage } from '@/features/admin-courses/AdminExamManagementPage';
import { AdminPracticeManagementPage } from '@/features/admin-courses/AdminPracticeManagementPage';
import { AdminCourseContentManagementPage } from '@/features/admin-courses/AdminCourseContentManagementPage';
import { AdminExploreMenuPage } from '@/features/admin-courses/AdminExploreMenuPage';
import { AdminPublicExamManagementPage } from '@/features/admin-courses/AdminPublicExamManagementPage';
import { AdminAllLearningPathsPage } from '@/features/admin-learning-paths/AdminAllLearningPathsPage';
import { AdminCreateLearningPathPage } from '@/features/admin-learning-paths/AdminCreateLearningPathPage';
import { AdminLearningPathOrganizerPage } from '@/features/admin-learning-paths/AdminLearningPathOrganizerPage';
import { AdminPathTemplatesPage } from '@/features/admin-learning-paths/AdminPathTemplatesPage';
import { AdminStudentsPage } from '@/features/admin-users/AdminStudentsPage';
import { AdminEnrollmentsPage } from '@/features/admin-users/AdminEnrollmentsPage';
import { AdminStaffPage } from '@/features/admin-users/AdminStaffPage';
import { AdminStaffInvitationsPage } from '@/features/admin-users/AdminStaffInvitationsPage';
import { AdminRecycleBinPage } from '@/features/admin-users/AdminRecycleBinPage';
import { AdminRolesPermissionsPage } from '@/features/admin-users/AdminRolesPermissionsPage';
import { AdminTheoryPage } from '@/features/admin-theory/AdminTheoryPage';
import { AdminTheoryEditorPage } from '@/features/admin-theory/AdminTheoryEditorPage';
import { AdminVocabularyBankPage } from '@/features/admin-vocabulary/AdminVocabularyBankPage';
import { AdminKanjiBankPage } from '@/features/admin-kanji/AdminKanjiBankPage';
import { AdminAlphabetBankPage } from '@/features/admin-alphabet-bank/AdminAlphabetBankPage';
import { AdminTranslationsPage } from '@/features/admin-translations/AdminTranslationsPage';
import { AdminMediaPage } from '@/features/admin-media/AdminMediaPage';
import { AdminDirectMarketingPage } from '@/features/admin-marketing/AdminDirectMarketingPage';
import { AdminEmailMarketingPage as NewAdminEmailMarketingPage } from '@/features/admin-marketing/AdminEmailMarketingPage';
import {
  AdminGameStudioPage,
  PlayStoreGamesHub,
} from '@/features/admin-game-studio/AdminGameStudioPage';
import { AdminEconomyConfigPage } from '@/features/admin-game-studio/AdminEconomyConfigPage';
import { AdminShopPage } from '@/features/admin-game-studio/AdminShopPage';
import {
  AdminSubscriptionPlansPage,
  GlobalSpacePlansEditor,
} from '@/features/admin-game-studio/AdminSubscriptionPlansPage';
import { StudentShopPage } from '@/features/student-dashboard/StudentShopPage';
import { UserStreakCalendarPage } from '@/features/student-dashboard/UserStreakCalendarPage';
import { KnowmiliBusinessPage } from '@/features/business/KnowmiliBusinessPage';
import { PublicPricingPage } from '@/features/subscriptions/PublicPricingPage';
import { CheckoutPage } from '@/features/subscriptions/CheckoutPage';
import { AdminWrongAnswerConfigPage } from '@/features/admin-game-studio/AdminWrongAnswerConfigPage';
import { AdminLeaderboardsPage } from '@/features/admin-game-studio/AdminLeaderboardsPage';
import { AdminNotificationCenterPage } from '@/features/admin-notifications/AdminNotificationCenterPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { AdminLoginPage } from '@/features/auth/AdminLoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <StudentLayout />,
    children: [
      { index: true, element: <StudentHomePage /> },
      { path: 'courses', element: <CoursesPage /> },
      { path: ':userId/courses', element: <CoursesPage /> },
      { path: 'explore', element: <ExploreCatalogPage /> },
      { path: 'explore/*', element: <ExploreCatalogPage /> },
      { path: ':userId/explore', element: <ExploreCatalogPage /> },
      { path: ':userId/explore/*', element: <ExploreCatalogPage /> },
      { path: 'search', element: <SearchResultsPage /> },
      { path: ':userId/search', element: <SearchResultsPage /> },
      {
        path: 'teachers',
        element: (
          <LazyRoute>
            <TeacherMarketplacePage />
          </LazyRoute>
        ),
      },
      {
        path: 'teachers/:teacherId',
        element: (
          <LazyRoute>
            <PublicTeacherProfilePage />
          </LazyRoute>
        ),
      },
      {
        path: 'teachers/:teacherId/hire',
        element: (
          <LazyRoute>
            <TeacherHireCheckoutPage />
          </LazyRoute>
        ),
      },
      {
        path: ':userId/teachers/:teacherId',
        element: (
          <LazyRoute>
            <PublicTeacherProfilePage />
          </LazyRoute>
        ),
      },
      {
        path: ':userId/teachers/:teacherId/hire',
        element: (
          <LazyRoute>
            <TeacherHireCheckoutPage />
          </LazyRoute>
        ),
      },
      { path: 'learning-guide', element: <Navigate to="/" replace /> },
      { path: ':userId/learning-guide', element: <Navigate to="/" replace /> },
      { path: 'theory', element: <StudentTheoryLibraryPage /> },
      { path: ':userId/theory', element: <StudentTheoryLibraryPage /> },
      { path: 'exam/:subCategoryId', element: <StudentExamPage /> },
      { path: ':userId/exam/:subCategoryId', element: <StudentExamPage /> },
      {
        path: ':userId/learning-path/skip/:subCategoryId/:nodeId',
        element: <StudentSkipExamPage />,
      },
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
      {
        path: 'explore/games',
        element: (
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <PlayStoreGamesHub />
          </div>
        ),
      },
      { path: 'pricing', element: <PublicPricingPage /> },
      { path: 'knowmili-business', element: <KnowmiliBusinessPage /> },
      { path: ':userId/knowmili-business', element: <KnowmiliBusinessPage /> },
      {
        path: 'all-teachers',
        element: (
          <LazyRoute>
            <AllTeachersPage />
          </LazyRoute>
        ),
      },
      {
        path: ':userId/all-teachers',
        element: (
          <LazyRoute>
            <AllTeachersPage />
          </LazyRoute>
        ),
      },
      { path: 'buy-course/:subCategoryId', element: <CourseBuyPage /> },
      { path: ':userId/buy-course/:subCategoryId', element: <CourseBuyPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: ':userId/checkout', element: <CheckoutPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: '*', element: <DynamicCategoryPage /> },
    ],
  },
  {
    path: '/teacher',
    element: <TeacherRootGate />,
  },
  {
    path: '/teacher/dashboard',
    element: <TeacherRootGate />,
  },
  {
    path: '/teacher/:teacherId/subject-setup',
    element: (
      <LazyRoute>
        <TeacherSubjectSetupPage />
      </LazyRoute>
    ),
  },
  {
    path: '/teacher/:teacherId',
    element: <TeacherLayout />,
    children: [
      {
        index: true,
        element: (
          <LazyRoute>
            <TeacherOverviewPage />
          </LazyRoute>
        ),
      },
      {
        path: 'dashboard',
        element: <TeacherDashboardSubrouteRedirect />,
      },
      {
        path: 'about-me',
        element: (
          <LazyRoute>
            <TeacherAboutMePage />
          </LazyRoute>
        ),
      },
      {
        path: 'onboarding',
        element: (
          <LazyRoute>
            <TeacherOnboardingPage />
          </LazyRoute>
        ),
      },
      {
        path: 'students',
        element: (
          <LazyRoute>
            <TeacherStudentsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'students/:contractId',
        element: (
          <LazyRoute>
            <IndividualStudentWorkspacePage />
          </LazyRoute>
        ),
      },
      {
        path: 'hire-requests',
        element: (
          <LazyRoute>
            <TeacherHireRequestsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'courses',
        element: (
          <LazyRoute>
            <TeacherCoursesPage />
          </LazyRoute>
        ),
      },
      {
        path: 'packages',
        element: (
          <LazyRoute>
            <TeacherPackagesPage />
          </LazyRoute>
        ),
      },
      {
        path: 'learning-plans',
        element: (
          <LazyRoute>
            <TeacherLearningPlansPage />
          </LazyRoute>
        ),
      },
      {
        path: 'live-classes',
        element: (
          <LazyRoute>
            <TeacherLiveClassesPage />
          </LazyRoute>
        ),
      },
      {
        path: 'calendar',
        element: (
          <LazyRoute>
            <TeacherCalendarPage />
          </LazyRoute>
        ),
      },
      {
        path: 'assignments',
        element: (
          <LazyRoute>
            <TeacherAssignmentsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'materials',
        element: (
          <LazyRoute>
            <TeacherStudyMaterialsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'question-bank',
        element: (
          <LazyRoute>
            <TeacherQuestionBankPage />
          </LazyRoute>
        ),
      },
      {
        path: 'ai-assistant',
        element: (
          <LazyRoute>
            <TeacherAiAssistantPage />
          </LazyRoute>
        ),
      },
      {
        path: 'exams',
        element: (
          <LazyRoute>
            <TeacherFullExamManagementPage />
          </LazyRoute>
        ),
      },
      {
        path: 'exams/:paperType',
        element: (
          <LazyRoute>
            <TeacherFullExamManagementPage />
          </LazyRoute>
        ),
      },
      {
        path: 'theory',
        element: (
          <LazyRoute>
            <TeacherTheoryLibraryPage />
          </LazyRoute>
        ),
      },
      {
        path: 'exam-results',
        element: (
          <LazyRoute>
            <TeacherExamsPage mode="results" />
          </LazyRoute>
        ),
      },
      {
        path: 'analytics',
        element: (
          <LazyRoute>
            <TeacherAnalyticsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <LazyRoute>
            <TeacherProgressReportsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'messages',
        element: (
          <LazyRoute>
            <TeacherMessagesPage />
          </LazyRoute>
        ),
      },
      {
        path: 'announcements',
        element: (
          <LazyRoute>
            <TeacherAnnouncementsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'notifications',
        element: (
          <LazyRoute>
            <TeacherNotificationsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'earnings',
        element: (
          <LazyRoute>
            <TeacherFinancePage section="earnings" />
          </LazyRoute>
        ),
      },
      {
        path: 'transactions',
        element: (
          <LazyRoute>
            <TeacherFinancePage section="transactions" />
          </LazyRoute>
        ),
      },
      {
        path: 'withdrawals',
        element: (
          <LazyRoute>
            <TeacherFinancePage section="withdrawals" />
          </LazyRoute>
        ),
      },
      {
        path: 'reviews',
        element: (
          <LazyRoute>
            <TeacherReviewsPage />
          </LazyRoute>
        ),
      },
      {
        path: 'profile',
        element: (
          <LazyRoute>
            <TeacherAccountPage tab="profile" />
          </LazyRoute>
        ),
      },
      {
        path: 'availability',
        element: (
          <LazyRoute>
            <TeacherAccountPage tab="availability" />
          </LazyRoute>
        ),
      },
      {
        path: 'verification',
        element: (
          <LazyRoute>
            <TeacherAccountPage tab="verification" />
          </LazyRoute>
        ),
      },
      {
        path: 'settings',
        element: (
          <LazyRoute>
            <TeacherAccountPage tab="settings" />
          </LazyRoute>
        ),
      },
      {
        path: 'help',
        element: (
          <LazyRoute>
            <TeacherAccountPage tab="help" />
          </LazyRoute>
        ),
      },
      {
        path: '*',
        element: <TeacherDashboardSubrouteRedirect />,
      },
    ],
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
      {
        path: 'find-teacher',
        element: (
          <LazyRoute>
            <TeacherMarketplacePage />
          </LazyRoute>
        ),
      },
      {
        path: 'my-teachers',
        element: (
          <LazyRoute>
            <StudentMyTeachersPage />
          </LazyRoute>
        ),
      },
      {
        path: 'my-teachers/:contractId',
        element: (
          <LazyRoute>
            <StudentPersonalWorkspacePage />
          </LazyRoute>
        ),
      },
      { path: 'games-store', element: <UserDashboardSectionPage section="practice" /> },
      { path: 'practice', element: <UserDashboardSectionPage section="practice" /> },
      { path: 'guide', element: <GamifiedGuideDashboardPage /> },
      { path: 'theory', element: <StudentTheoryLibraryPage /> },
      { path: 'vocabulary', element: <StudentVocabularyBankPage /> },
      { path: 'kanji', element: <StudentKanjiBankPage /> },
      { path: 'streak', element: <UserStreakCalendarPage /> },
      { path: 'leaderboards', element: <StudentLeaderboardsPage /> },
      { path: 'progress', element: <UserDashboardSectionPage section="progress" /> },
      { path: 'bookmarks', element: <UserDashboardSectionPage section="bookmarks" /> },
      { path: 'plans', element: <Navigate to=".." replace /> },
      { path: 'shop', element: <StudentShopPage /> },
      { path: 'settings', element: <UserSettingsPage /> },
      { path: 'help', element: <UserDashboardSectionPage section="help" /> },
    ],
  },
  {
    path: '/guide',
    element: <Navigate to="/" replace />,
  },
  {
    path: '/play/:lessonId',
    element: <PlayRouteResolver />,
  },
  {
    path: '/admin/login',
    element: <AdminLoginPage />,
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      // Overview
      { index: true, element: <AdminHomePage /> },
      { path: 'dashboard', element: <AdminHomePage /> },
      { path: 'recent-activities', element: <AdminRecentActivitiesPage /> },
      { path: 'user-management', element: <AdminUserManagementPage /> },
      { path: 'quick-actions', element: <AdminQuickActionsPage /> },
      { path: 'learning-analytics', element: <AdminLearningAnalyticsPage /> },
      { path: 'student-analytics', element: <AdminStudentAnalyticsPage /> },
      { path: 'student/:userId', element: <AdminStudentDetailPage /> },
      { path: 'content-analytics', element: <AdminContentAnalyticsPage /> },
      { path: 'course-analytics', element: <AdminCourseAnalyticsPage /> },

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
      { path: 'course-duration-management', element: <AdminCourseDurationPage /> },
      { path: 'exam-management', element: <AdminExamManagementPage /> },
      { path: 'practice-management', element: <AdminPracticeManagementPage /> },
      { path: 'course-content-management', element: <AdminCourseContentManagementPage /> },
      { path: 'explore-menu', element: <AdminExploreMenuPage /> },
      { path: 'public-exam-management', element: <AdminPublicExamManagementPage /> },
      { path: 'public-exam-management/:examKind', element: <AdminPublicExamManagementPage /> },
      {
        path: 'public-exam-management/:examKind/:paperType',
        element: <AdminPublicExamManagementPage />,
      },
      { path: 'theory-management', element: <Navigate to="/admin/all-theory" replace /> },
      { path: 'course-theory-management', element: <Navigate to="/admin/all-theory" replace /> },

      // Academic Management — Learning Path Builder
      { path: 'all-learning-paths', element: <AdminAllLearningPathsPage /> },
      { path: 'create-learning-path', element: <AdminCreateLearningPathPage /> },
      { path: 'learning-path-organizer', element: <AdminLearningPathOrganizerPage /> },
      { path: 'path-templates', element: <AdminPathTemplatesPage /> },

      // Content Management — Theory Library
      { path: 'all-theory', element: <AdminTheoryPage /> },
      { path: 'theory', element: <AdminTheoryPage /> },
      { path: 'theory/create', element: <AdminTheoryEditorPage /> },
      { path: 'learning-guide', element: <Navigate to="/admin/all-learning-paths" replace /> },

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
      { path: 'direct-marketing', element: <AdminDirectMarketingPage /> },
      { path: 'game-preview', element: <AdminGameStudioPage sectionTitle="Game Preview" /> },
      {
        path: 'wrong-answer-behavior',
        element: <AdminWrongAnswerConfigPage />,
      },
      {
        path: 'xp-hearts-streaks',
        element: <AdminEconomyConfigPage />,
      },
      { path: 'shop', element: <AdminShopPage /> },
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

      // User Management & Teacher Marketplace Operations
      { path: 'all-students', element: <AdminStudentsPage /> },
      { path: 'students', element: <AdminStudentsPage /> },
      { path: 'questions', element: <AdminQuestionsPage /> },
      { path: 'questions/create', element: <AdminQuestionBuilderPage /> },
      { path: 'enrollments-progress', element: <AdminEnrollmentsPage /> },
      { path: 'administrators-creators', element: <AdminStaffPage /> },
      { path: 'staff-invitations', element: <AdminStaffInvitationsPage /> },
      { path: 'roles-permissions', element: <AdminRolesPermissionsPage /> },
      {
        path: 'teacher-verifications',
        element: (
          <LazyRoute>
            <AdminTeacherOperationsPage initialTab="verifications" />
          </LazyRoute>
        ),
      },
      {
        path: 'teaching-contracts',
        element: (
          <LazyRoute>
            <AdminTeacherOperationsPage initialTab="contracts" />
          </LazyRoute>
        ),
      },
      {
        path: 'teacher-finances',
        element: (
          <LazyRoute>
            <AdminTeacherOperationsPage initialTab="finances" />
          </LazyRoute>
        ),
      },
      {
        path: 'teacher-payouts',
        element: (
          <LazyRoute>
            <AdminTeacherOperationsPage initialTab="payouts" />
          </LazyRoute>
        ),
      },
      {
        path: 'teacher-moderation',
        element: (
          <LazyRoute>
            <AdminTeacherOperationsPage initialTab="moderation" />
          </LazyRoute>
        ),
      },
      {
        path: 'teacher-audit-logs',
        element: (
          <LazyRoute>
            <AdminTeacherOperationsPage initialTab="audit" />
          </LazyRoute>
        ),
      },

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
        element: <AdminSubscriptionPlansPage />,
      },
      {
        path: 'global-space-plans',
        element: <GlobalSpacePlansEditor />,
      },
      {
        path: 'recycle-bin',
        element: <AdminRecycleBinPage />,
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
        element: <AdminSystemSettingsPage />,
      },
      { path: 'ads-manager', element: <AdminAdsManagerPage /> },
      { path: 'email-marketing', element: <NewAdminEmailMarketingPage /> },
      { path: 'social-media', element: <AdminSocialMediaPage /> },
      { path: 'price-discounts', element: <AdminPriceDeskPage /> },
    ],
  },
]);
