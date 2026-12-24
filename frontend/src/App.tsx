import { Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './features/auth/AuthContext';
import {
  HomeRedirect,
  RequireGuest,
  RequireRole,
  RequireSuspended,
  RequireUnverified,
} from './features/auth/RouteGuards';
import { AdminPage } from './routes/AdminPage';
import { AttemptPage } from './routes/AttemptPage';
import { ExamEditorPage } from './routes/ExamEditorPage';
import { IdentityVerifyPage } from './routes/IdentityVerifyPage';
import { LoginPage } from './routes/LoginPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { StudentPage } from './routes/StudentPage';
import { SuspendedPage } from './routes/SuspendedPage';
import { TeacherPage } from './routes/TeacherPage';
import { VerifyEmailPage } from './routes/VerifyEmailPage';

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route
            path="/login"
            element={
              <RequireGuest>
                <LoginPage />
              </RequireGuest>
            }
          />
          <Route
            path="/verify-email"
            element={
              <RequireUnverified>
                <VerifyEmailPage />
              </RequireUnverified>
            }
          />
          <Route
            path="/suspended"
            element={
              <RequireSuspended>
                <SuspendedPage />
              </RequireSuspended>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireRole requiredRole="admin">
                <AdminPage />
              </RequireRole>
            }
          />
          <Route
            path="/teacher"
            element={
              <RequireRole requiredRole="teacher">
                <TeacherPage />
              </RequireRole>
            }
          />
          <Route
            path="/teacher/exams/:examId"
            element={
              <RequireRole requiredRole="teacher">
                <ExamEditorPage />
              </RequireRole>
            }
          />
          <Route
            path="/student"
            element={
              <RequireRole requiredRole="student">
                <StudentPage />
              </RequireRole>
            }
          />
          <Route
            path="/student/exams/:examId/verify"
            element={
              <RequireRole requiredRole="student">
                <IdentityVerifyPage />
              </RequireRole>
            }
          />
          <Route
            path="/student/exams/:examId/attempt"
            element={
              <RequireRole requiredRole="student">
                <AttemptPage />
              </RequireRole>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ErrorBoundary>
  );
}
