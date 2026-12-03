import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/auth/LoginPage'
import AdminOwnersPage from './pages/admin/AdminOwnersPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/owners" element={<AdminOwnersPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App