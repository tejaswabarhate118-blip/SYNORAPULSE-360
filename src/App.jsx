import { Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import TeacherLoginPage from './pages/TeacherLoginPage';
import TeacherDashboard from './pages/TeacherDashboard';
import TeacherMyClassPage from './pages/TeacherMyClassPage';
import TeacherStudentInfoPage from './pages/TeacherStudentInfoPage';
import TeacherLeavePage from './pages/TeacherLeavePage';
import TeacherStudentLeavePage from './pages/TeacherStudentLeavePage';
import TeacherMarksPage from './pages/TeacherMarksPage';
import TeacherEventsPage from './pages/TeacherEventsPage';
import TeacherLostFoundPage from './pages/TeacherLostFoundPage';
import TeacherNoticesPage from './pages/TeacherNoticesPage';
import StudentDashboard from './pages/StudentDashboard';
import StudentMarksPage from './pages/StudentMarksPage';
import StudentSubjectNoticesPage from './pages/StudentSubjectNoticesPage';
import PyqAnalyzerPage from './pages/PyqAnalyzerPage';
import CareerGuidancePage from './pages/CareerGuidancePage';
import NoticesPage from './pages/NoticesPage';
import NoticeDetailsPage from './pages/NoticeDetailsPage';
import EventsPage from './pages/EventsPage';
import EventDetailsPage from './pages/EventDetailsPage';
import LostFoundPage from './pages/LostFoundPage';
import CreateLostFoundPage from './pages/CreateLostFoundPage';
import LeaveApplicationPage from './pages/LeaveApplicationPage';
import ProfilePage from './pages/ProfilePage';

import AdminDashboard from './pages/AdminDashboard';
import AdminNoticesPage from './pages/AdminNoticesPage';
import AdminEventsPage from './pages/AdminEventsPage';
import AdminLostFoundPage from './pages/AdminLostFoundPage';
import AdminCreateTeacherPage from './pages/AdminCreateTeacherPage';
import AdminManageStudentsPage from './pages/AdminManageStudentsPage';
import AdminMarksReportPage from './pages/AdminMarksReportPage';
import AdminClassTeacherPage from './pages/AdminClassTeacherPage';
import AdminTeacherLeavePage from './pages/AdminTeacherLeavePage';
import AdminSuspensionPage from './pages/AdminSuspensionPage';

import NotFoundPage from './pages/NotFoundPage';

function ShellPage({ children, requiredRole }) {
  return (
    <ProtectedRoute requiredRole={requiredRole}>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/teacher-login" element={<TeacherLoginPage />} />

      {/* Protected Teacher Routes */}
      <Route
        path="/teacher"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherDashboard />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/my-class"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherMyClassPage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/students"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherStudentInfoPage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/leave"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherLeavePage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/student-leave"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherStudentLeavePage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/marks"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherMarksPage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/events"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherEventsPage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/lost-found"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherLostFoundPage />
          </ShellPage>
        }
      />
      <Route
        path="/teacher/notices"
        element={
          <ShellPage requiredRole="teacher">
            <TeacherNoticesPage />
          </ShellPage>
        }
      />

      {/* Student & Authenticated Campus Routes */}
      <Route
        path="/dashboard"
        element={
          <ShellPage requiredRole="student">
            <StudentDashboard />
          </ShellPage>
        }
      />
      <Route
        path="/pyq-analyzer"
        element={
          <ShellPage requiredRole="student">
            <PyqAnalyzerPage />
          </ShellPage>
        }
      />
      <Route
        path="/career-guidance"
        element={
          <ShellPage requiredRole="student">
            <CareerGuidancePage />
          </ShellPage>
        }
      />
      <Route
        path="/notices"
        element={
          <ShellPage>
            <NoticesPage />
          </ShellPage>
        }
      />
      <Route
        path="/subject-notices"
        element={
          <ShellPage requiredRole="student">
            <StudentSubjectNoticesPage />
          </ShellPage>
        }
      />
      <Route
        path="/my-marks"
        element={
          <ShellPage requiredRole="student">
            <StudentMarksPage />
          </ShellPage>
        }
      />
      <Route
        path="/notices/:id"
        element={
          <ShellPage>
            <NoticeDetailsPage />
          </ShellPage>
        }
      />
      <Route
        path="/events"
        element={
          <ShellPage>
            <EventsPage />
          </ShellPage>
        }
      />
      <Route
        path="/events/:id"
        element={
          <ShellPage>
            <EventDetailsPage />
          </ShellPage>
        }
      />
      <Route
        path="/lost-found"
        element={
          <ShellPage>
            <LostFoundPage />
          </ShellPage>
        }
      />
      <Route
        path="/lost-found/new"
        element={
          <ShellPage>
            <CreateLostFoundPage />
          </ShellPage>
        }
      />
      <Route
        path="/leave"
        element={
          <ShellPage requiredRole="student">
            <LeaveApplicationPage />
          </ShellPage>
        }
      />
      <Route
        path="/profile"
        element={
          <ShellPage>
            <ProfilePage />
          </ShellPage>
        }
      />

      {/* Protected Admin Routes (RBAC verified via user role & Firestore rules) */}
      <Route
        path="/admin"
        element={
          <ShellPage requiredRole="admin">
            <AdminDashboard />
          </ShellPage>
        }
      />
      <Route
        path="/admin/notices"
        element={
          <ShellPage requiredRole="admin">
            <AdminNoticesPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/events"
        element={
          <ShellPage requiredRole="admin">
            <AdminEventsPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/lost-found"
        element={
          <ShellPage requiredRole="admin">
            <AdminLostFoundPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/teachers"
        element={
          <ShellPage requiredRole="admin">
            <AdminCreateTeacherPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/students"
        element={
          <ShellPage requiredRole="admin">
            <AdminManageStudentsPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/marks"
        element={
          <ShellPage requiredRole="admin">
            <AdminMarksReportPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/class-teachers"
        element={
          <ShellPage requiredRole="admin">
            <AdminClassTeacherPage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/teacher-leave"
        element={
          <ShellPage requiredRole="admin">
            <AdminTeacherLeavePage />
          </ShellPage>
        }
      />
      <Route
        path="/admin/suspensions"
        element={
          <ShellPage requiredRole="admin">
            <AdminSuspensionPage />
          </ShellPage>
        }
      />

      {/* Fallback 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
