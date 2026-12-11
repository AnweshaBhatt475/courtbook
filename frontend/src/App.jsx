import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AdminLayout from './components/AdminLayout'
import OwnerLayout from './components/OwnerLayout'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminOwnersPage from './pages/admin/AdminOwnersPage'
import AdminCourtsPage from './pages/admin/AdminCourtsPage'
import OwnerCourtsPage from './pages/owner/OwnerCourtsPage'
import OwnerSlotTimingsPage from './pages/owner/OwnerSlotTimingsPage'
import PublicCourtsPage from './pages/public/PublicCourtsPage'
import PublicCourtDetailPage from './pages/public/PublicCourtDetailPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/courts" element={<PublicCourtsPage />} />
        <Route path="/courts/:id" element={<PublicCourtDetailPage />} />

        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="owners" element={<AdminOwnersPage />} />
          <Route path="courts" element={<AdminCourtsPage />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>

        <Route path="/owner" element={<OwnerLayout />}>
          <Route index element={<Navigate to="/owner/courts" replace />} />
          <Route path="courts" element={<OwnerCourtsPage />} />
          <Route
            path="courts/:courtId/slots"
            element={<OwnerSlotTimingsPage />}
          />
          <Route path="*" element={<Navigate to="/owner/courts" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
