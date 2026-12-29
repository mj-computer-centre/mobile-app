// The admin panel: staff manage courses and what they hold (units, lessons, chapters, videos,
// PDFs, tests), the notices on Home, contact details and staff.
// The same screens run inside the app (Admin tab) and on the admin website.
export { AdminHomeScreen } from './dashboard/admin-home-screen';
export { CourseEditorScreen } from './courses/course-editor-screen';
export { NewCourseScreen } from './courses/new-course-screen';
export { SectionEditorScreen } from './sections/section-editor-screen';
export { LibraryScreen } from './library/library-screen';
export { StudentScreen } from './people/student-screen';
export { StudentsScreen } from './people/students-screen';
export { StaffScreen } from './people/staff-screen';
export { DocumentEditorScreen } from './documents/document-editor-screen';
export { DocumentsScreen } from './documents/documents-screen';
export { MessagesScreen } from './messages/messages-screen';
export { NoticeEditorScreen } from './home-content/notice-editor-screen';
export { NoticesScreen } from './home-content/notices-screen';
export { SettingsScreen } from './home-content/settings-screen';
export { NewTestScreen } from './tests/new-test-screen';
export { TestAttemptScreen } from './tests/test-attempt-screen';
export { TestEditorScreen } from './tests/test-editor-screen';
export { TestResultsScreen } from './tests/test-results-screen';
export { TestsAdminScreen } from './tests/tests-admin-screen';
export { CommentsAdminScreen } from './comments/comments-admin-screen';
export { NewTestSeriesScreen } from './test-series/new-test-series-screen';
export { TestSeriesEditorScreen } from './test-series/test-series-editor-screen';

// Query keys and data shapes, for code that fills the cache (dev-bypass demo data).
export { adminKeys } from './shared/keys';
export { adminCommentKeys } from './comments/hooks';
export type { CourseRecord } from './courses/api';
export type { SectionDetail, LibrarySection } from './sections/api';
export type { ContentEntry } from './content/api';
export type { LibraryLesson } from './lessons/api';
export type { DashboardStats, StaffMember, Student } from './people/api';
export type { DayLesson } from './people/activity-api';
