import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StaffAuthProvider, useStaffAuth } from './context/StaffAuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminLayout } from './layouts/AdminLayout';
import { StaffLayout } from './layouts/StaffLayout';
import { ContentApprovalsPage } from './pages/ContentApprovalsPage';
import { CourseAssignmentsPage } from './pages/CourseAssignmentsPage';
import { CourseContentBuilderPage } from './pages/CourseContentBuilderPage';
import { CourseProgressPage } from './pages/CourseProgressPage';
import { CoursesPage } from './pages/CoursesPage';
import { DashboardPage } from './pages/DashboardPage';
import { DoubtsPage } from './pages/DoubtsPage';
import { FeeStructurePage } from './pages/FeeStructurePage';
import { LoginPage } from './pages/LoginPage';
import { ReportsPage } from './pages/ReportsPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffAttendancePage } from './pages/StaffAttendancePage';
import { StaffCourseWorkspacePage } from './pages/StaffCourseWorkspacePage';
import { StaffCoursesPage } from './pages/StaffCoursesPage';
import { StaffDashboardPage } from './pages/StaffDashboardPage';
import { StaffDoubtsPage } from './pages/StaffDoubtsPage';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { StaffNotificationsPage } from './pages/StaffNotificationsPage';
import { StaffProfilePage } from './pages/StaffProfilePage';
import { StaffRequestsPage } from './pages/StaffRequestsPage';
import { StaffSignupPage } from './pages/StaffSignupPage';
import { StaffStudentsPage } from './pages/StaffStudentsPage';
import { StudentAttendancePage } from './pages/StudentAttendancePage';
import { StudentRegistrationPage } from './pages/StudentRegistrationPage';
import { StudentsPage } from './pages/StudentsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400">
        Verifying LearnSphere Admin session...
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400">
        Loading LearnSphere Admin...
      </div>
    );
  }

  if (admin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

function ProtectedStaffRoute({ children }: { children: React.ReactNode }) {
  const { staffUser, loading } = useStaffAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400">
        Verifying Staff Portal session...
      </div>
    );
  }

  if (!staffUser) {
    return <Navigate to="/staff/login" replace />;
  }

  return <>{children}</>;
}

function StaffPublicRoute({ children }: { children: React.ReactNode }) {
  const { staffUser, loading } = useStaffAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400">
        Loading Staff Portal...
      </div>
    );
  }

  if (staffUser) {
    return <Navigate to="/staff" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <StaffAuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Staff Portal Routes */}
              <Route
                path="/staff/login"
                element={
                  <StaffPublicRoute>
                    <StaffLoginPage />
                  </StaffPublicRoute>
                }
              />
              <Route
                path="/staff/signup"
                element={
                  <StaffPublicRoute>
                    <StaffSignupPage />
                  </StaffPublicRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedStaffRoute>
                    <StaffLayout />
                  </ProtectedStaffRoute>
                }
              >
                <Route index element={<StaffDashboardPage />} />
                <Route path="courses" element={<StaffCoursesPage />} />
                <Route path="courses/:courseId" element={<StaffCourseWorkspacePage />} />
                <Route path="students" element={<StaffStudentsPage />} />
                <Route path="doubts" element={<StaffDoubtsPage />} />
                <Route path="notifications" element={<StaffNotificationsPage />} />
                <Route path="profile" element={<StaffProfilePage />} />
              </Route>

              {/* Admin Login */}
              <Route
                path="/login"
                element={
                  <PublicOnlyRoute>
                    <LoginPage />
                  </PublicOnlyRoute>
                }
              />

              {/* Admin Protected Routes (note: /staff/login & /staff/signup matched above; /staff below is protected staff portal) */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="registrations" element={<StudentRegistrationPage />} />
                <Route path="students" element={<StudentsPage />} />
                <Route path="courses" element={<CoursesPage />} />
                <Route path="courses/:id/content" element={<CourseContentBuilderPage />} />
                <Route path="content-approvals" element={<ContentApprovalsPage />} />
                <Route path="fees" element={<FeeStructurePage />} />
                <Route path="student-attendance" element={<StudentAttendancePage />} />
                <Route path="staff-requests" element={<StaffRequestsPage />} />
                <Route path="staff-management" element={<StaffManagementPage />} />
                <Route path="staff-attendance" element={<StaffAttendancePage />} />
                <Route path="assignments" element={<CourseAssignmentsPage />} />
                <Route path="progress" element={<CourseProgressPage />} />
                <Route path="doubts" element={<DoubtsPage />} />
                <Route path="reviews" element={<ReviewsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </StaffAuthProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
