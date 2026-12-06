import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminLayout } from './layouts/AdminLayout';
import { CourseAssignmentsPage } from './pages/CourseAssignmentsPage';
import { CourseProgressPage } from './pages/CourseProgressPage';
import { CoursesPage } from './pages/CoursesPage';
import { DashboardPage } from './pages/DashboardPage';
import { FeeStructurePage } from './pages/FeeStructurePage';
import { LoginPage } from './pages/LoginPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffAttendancePage } from './pages/StaffAttendancePage';
import { StaffManagementPage } from './pages/StaffManagementPage';
import { StudentAttendancePage } from './pages/StudentAttendancePage';
import { StudentRegistrationPage } from './pages/StudentRegistrationPage';
import { StudentsPage } from './pages/StudentsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400">
        Verifying administrator session...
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
        Loading...
      </div>
    );
  }

  if (admin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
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
              <Route path="fees" element={<FeeStructurePage />} />
              <Route path="student-attendance" element={<StudentAttendancePage />} />
              <Route path="staff" element={<StaffManagementPage />} />
              <Route path="staff-attendance" element={<StaffAttendancePage />} />
              <Route path="assignments" element={<CourseAssignmentsPage />} />
              <Route path="progress" element={<CourseProgressPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
