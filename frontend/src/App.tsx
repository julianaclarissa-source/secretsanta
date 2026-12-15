import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import { LoginPage } from './features/auth/LoginPage'
import { VerifyEmailPage } from './features/auth/VerifyEmailPage'
import { HomePage } from './features/home/HomePage'
import { GrupoInfoPage } from './features/groups/GrupoInfoPage'
import { AdminPage } from './features/admin/AdminPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { SinoPage } from './features/notifications/SinoPage'
import { ChatPage } from './features/chat/ChatPage'
import {
  ContatoPage,
  FaqPage,
  PrivacidadePage,
  SobrePage,
} from './features/legal/LegalPages'
import { InviteAcceptPage } from './features/groups/InviteAcceptPage'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) {
    return <div className="grid min-h-screen place-items-center text-ink/60">Carregando…</div>
  }
  if (!user) {
    const q = location.search || ''
    return <Navigate to={`/login${q}`} replace />
  }
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verificar-email" element={<VerifyEmailPage />} />
        <Route path="/convite/:token" element={<InviteAcceptPage />} />
        <Route path="/sobre" element={<SobrePage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/contato" element={<ContatoPage />} />
        <Route path="/privacidade" element={<PrivacidadePage />} />
        <Route
          element={
            <PrivateRoute>
              <AppShell />
            </PrivateRoute>
          }
        >
          <Route path="/" element={<HomePage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/grupo" element={<GrupoInfoPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/user" element={<Navigate to="/perfil" replace />} />
          <Route path="/sino" element={<SinoPage />} />

        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
