import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { RoleGate } from './auth/RoleGate'
import { AppLayout } from './components/AppLayout'
import { RotateNotice } from './components/RotateNotice'
import { LoadingState } from './components/ui'
import { AskRisse } from './pages/AskRisse'
import { HomeRoute } from './pages/HomeRoute'
import { Login } from './pages/Login'
import { Modules } from './pages/Modules'
import { Notebooks } from './pages/Notebooks'
import { ProjectView } from './pages/ProjectView'
import { ProfileRoute } from './pages/ProfileRoute'
import { Practice } from './pages/Practice'

// Mentor pages (and the rich-text editor) load only for mentors.
const Classes = lazy(() => import('./pages/mentor/Classes').then((m) => ({ default: m.Classes })))
const ClassDetail = lazy(() => import('./pages/mentor/ClassDetail').then((m) => ({ default: m.ClassDetail })))
const StudentReport = lazy(() => import('./pages/mentor/StudentReport').then((m) => ({ default: m.StudentReport })))
const ClassInsights = lazy(() => import('./pages/mentor/ClassInsights').then((m) => ({ default: m.ClassInsights })))
const Library = lazy(() => import('./pages/mentor/Library').then((m) => ({ default: m.Library })))
const ModuleOverview = lazy(() => import('./pages/ModuleOverview').then((m) => ({ default: m.ModuleOverview })))
const LessonView = lazy(() => import('./pages/LessonView').then((m) => ({ default: m.LessonView })))
const ModuleEditor = lazy(() => import('./pages/mentor/ModuleEditor').then((m) => ({ default: m.ModuleEditor })))

export default function App() {
  return (
    <BrowserRouter>
      <RotateNotice />
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route element={<RoleGate role="student" />}>
                <Route path="notebooks" element={<Notebooks />} />
                <Route path="notebooks/ask" element={<AskRisse />} />
                <Route path="notebooks/projects/:projectId" element={<ProjectView />} />
                <Route path="modules" element={<Modules />} />
                <Route path="modules/:moduleId" element={<ModuleOverview />} />
                <Route path="modules/:moduleId/lessons/:lessonId" element={<LessonView />} />
                <Route path="practice/:moduleId/:stage" element={<Practice />} />
              </Route>
              {/* Shared: Your Space and Profile show the student or mentor version by role */}
              <Route index element={<HomeRoute />} />
              <Route path="profile" element={<ProfileRoute />} />
              <Route element={<RoleGate role="mentor" />}>
                <Route path="classes" element={<Classes />} />
                <Route path="classes/:classId" element={<ClassDetail />} />
                <Route path="classes/:classId/insights" element={<ClassInsights />} />
                <Route path="classes/:classId/students/:studentId" element={<StudentReport />} />
                <Route path="library" element={<Library />} />
                <Route path="library/:moduleId" element={<ModuleEditor />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
