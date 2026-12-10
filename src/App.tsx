import { createHashRouter, Navigate, Route, RouterProvider, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth'
import { ToastProvider } from './components/ui'
import Layout from './components/Layout'
import DemoPanel from './demo/DemoPanel'
import Login from './pages/auth/Login'
import SetPassword from './pages/auth/SetPassword'
import ForgotPassword from './pages/auth/ForgotPassword'
import Agent from './pages/owner/Agent'
import Dashboard from './pages/owner/Dashboard'
import AssignLessons from './pages/owner/AssignLessons'
import CallOuts from './pages/owner/CallOuts'
import Instructors from './pages/owner/Instructors'
import Awaiting from './pages/instructor/Awaiting'
import AvailableLessons from './pages/instructor/AvailableLessons'
import Availability from './pages/instructor/Availability'
import Notes from './pages/instructor/Notes'
import CalendarPage from './pages/shared/Calendar'
import DailySchedule from './pages/shared/DailySchedule'
import LessonDetails from './pages/shared/LessonDetails'
import History from './pages/shared/History'

function Routed() {
  const { user } = useAuth()
  if (!user)
    return (
      <Routes>
        <Route path="/set-password/:token" element={<SetPassword />} />
        <Route path="/forgot" element={<ForgotPassword />} />
        <Route path="*" element={<Login />} />
      </Routes>
    )
  const home =
    user.role === 'owner' ? '/dashboard' : user.hasSetAvailability ? '/awaiting' : '/availability'
  return (
    <Routes>
      <Route path="/set-password/:token" element={<SetPassword />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to={home} replace />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/day" element={<DailySchedule />} />
        <Route path="/day/:date" element={<DailySchedule />} />
        <Route path="/lesson/:id" element={<LessonDetails />} />
        <Route path="/history" element={<History />} />
        {user.role === 'owner' ? (
          <>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/agent" element={<Agent />} />
            <Route path="/assign" element={<AssignLessons />} />
            <Route path="/callout" element={<CallOuts />} />
            <Route path="/instructors" element={<Instructors />} />
          </>
        ) : (
          <>
            <Route path="/awaiting" element={<Awaiting />} />
            <Route path="/available" element={<AvailableLessons />} />
            <Route path="/availability" element={<Availability />} />
            <Route path="/notes" element={<Notes />} />
          </>
        )}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  )
}

function Root() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routed />
        <DemoPanel />
      </AuthProvider>
    </ToastProvider>
  )
}

// A data router (rather than <HashRouter>) so screens can block navigation, e.g. to warn about unsaved changes.
const router = createHashRouter([{ path: '*', element: <Root /> }])

export default function App() {
  return <RouterProvider router={router} />
}
