import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { RoleGate } from './auth/RoleGate'
import { AppLayout } from './components/AppLayout'
import { LoadingState } from './components/ui'
import { AskRisse } from './pages/AskRisse'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import { Modules } from './pages/Modules'
import { Notebooks } from './pages/Notebooks'
import { ProfileRoute } from './pages/ProfileRoute'

// Mentor pages (and the rich-text editor) load only for mentors.
const Classes = lazy(() => import('./pages/mentor/Classes').then((m) => ({ default: m.Classes })))
const ClassDetail = lazy(() => import('./pages/mentor/ClassDetail').then((m) => ({ default: m.ClassDetail })))
const Library = lazy(() => import('./pages/mentor/Library').then((m) => ({ default: m.Library })))
const ModuleOverview = lazy(() => import('./pages/ModuleOverview').then((m) => ({ default: m.ModuleOverview })))
const LessonView = lazy(() => import('./pages/LessonView').then((m) => ({ default: m.LessonView })))
const ModuleEditor = lazy(() => import('./pages/mentor/ModuleEditor').then((m) => ({ default: m.ModuleEditor })))

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route element={<AppLayout />}>
              <Route element={<RoleGate role="student" />}>
                <Route index element={<Home />} />
                <Route path="notebooks" element={<Notebooks />} />
                <Route path="notebooks/ask" element={<AskRisse />} />
                <Route path="modules" element={<Modules />} />
                <Route path="modules/:moduleId" element={<ModuleOverview />} />
                <Route path="modules/:moduleId/lessons/:lessonId" element={<LessonView />} />
              </Route>
              {/* Shared: shows the student or mentor profile by role */}
              <Route path="profile" element={<ProfileRoute />} />
              <Route element={<RoleGate role="mentor" />}>
                <Route path="classes" element={<Classes />} />
                <Route path="classes/:classId" element={<ClassDetail />} />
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
