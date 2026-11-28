import { Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { RoleGate } from './auth/RoleGate'
import { AppLayout } from './components/AppLayout'
import { RotateNotice } from './components/RotateNotice'
import { ScribbySplitShell } from './components/ScribbySplitShell'
import { LoadingState } from './components/ui'
import { AskRisse } from './pages/AskRisse'
import { HomeRoute } from './pages/HomeRoute'
import { Login } from './pages/Login'
import { LogView } from './pages/LogView'
import { Modules } from './pages/Modules'
import { Notebooks } from './pages/Notebooks'
import { ProjectView } from './pages/ProjectView'
import { ProfileRoute } from './pages/ProfileRoute'
import { Practice } from './pages/Practice'

// Mentor pages (and the rich-text editor) load on demand; see lazyPages.ts.
import {
  ClassDetail,
  Classes,
  ClassInsights,
  LessonView,
  Library,
  ModuleEditor,
  ModuleOverview,
  ScribbyDoPage,
  StudentReport,
} from './lazyPages'

export default function App() {
  return (
    <BrowserRouter>
      <RotateNotice />
      <Suspense fallback={<LoadingState />}>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route element={<RequireAuth />}>
            <Route element={<ScribbySplitShell />}>
              <Route element={<RoleGate role="student" />}>
                <Route path="scribby-do" element={<ScribbyDoPage sandbox />} />
                <Route path="modules/scribby-do" element={<ScribbyDoPage sandbox />} />
                <Route path="modules/:moduleId/scribby-do/:activityId" element={<ScribbyDoPage />} />
              </Route>
              <Route element={<RoleGate role="mentor" />}>
                <Route path="library/:moduleId/scribby-do/:activityId" element={<ScribbyDoPage preview />} />
              </Route>
              <Route element={<AppLayout />}>
                <Route element={<RoleGate role="student" />}>
                  <Route path="ask" element={<AskRisse />} />
                  <Route path="notebooks" element={<Notebooks />} />
                  <Route path="notebooks/ask" element={<AskRisse />} />
                  <Route path="notebooks/logs/:logId" element={<LogView />} />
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
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
