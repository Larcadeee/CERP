import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import { useAuth } from './lib/auth'
import { DispatchProvider } from './lib/dispatch'
import BoardPage from './pages/BoardPage'
import IncidentsPage from './pages/IncidentsPage'
import LoginPage from './pages/LoginPage'
import ReportsPage from './pages/ReportsPage'
import RespondersPage from './pages/RespondersPage'

function BootScreen() {
  return (
    <div className="flex h-full items-center justify-center bg-ink text-white">
      <div className="text-center">
        <span className="mx-auto flex size-10 items-center justify-center bg-live font-condensed text-base font-bold text-ink">
          DC
        </span>
        <p className="mt-4 font-mono text-[11px] tracking-[0.2em] text-white/50 uppercase">Connecting</p>
      </div>
    </div>
  )
}

function RequireAuth({ children }) {
  const { state } = useAuth()

  if (state !== 'authenticated') return <Navigate to="/login" replace />

  return children
}

export default function App() {
  const { state } = useAuth()

  if (state === 'loading') return <BootScreen />

  return (
    <Routes>
      <Route
        path="/login"
        element={state === 'authenticated' ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        element={
          <RequireAuth>
            <DispatchProvider>
              <AppShell />
            </DispatchProvider>
          </RequireAuth>
        }
      >
        <Route index element={<BoardPage />} />
        <Route path="incidents" element={<IncidentsPage />} />
        <Route path="responders" element={<RespondersPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
