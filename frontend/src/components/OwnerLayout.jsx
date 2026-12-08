import { useEffect, useState } from 'react'
import { Navigate, Outlet, useNavigate } from 'react-router-dom'
import Sidebar from './Sidebar'
import {
  clearStoredAuth,
  fetchCurrentUser,
  getHomePathForRole,
  getStoredAuth,
} from '../api/authApi'

const ownerNavItems = [
  {
    to: '/owner/courts',
    label: 'My Courts',
    icon: (
      <svg
        className="h-5 w-5"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 4v16M4 12h16"
        />
      </svg>
    ),
  },
]

export default function OwnerLayout() {
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [{ user: initialUser, token }] = useState(() => getStoredAuth())
  const [owner, setOwner] = useState(initialUser)

  const isAuthenticatedOwner = Boolean(token && owner && owner.role === 'OWNER')

  useEffect(() => {
    if (!isAuthenticatedOwner) return
    let cancelled = false

    fetchCurrentUser()
      .then((freshUser) => {
        if (!cancelled && freshUser) {
          setOwner(freshUser)
        }
      })
      .catch(() => {
        // Keep stored owner details if profile refresh fails (401 redirects via interceptor).
      })

    return () => {
      cancelled = true
    }
  }, [isAuthenticatedOwner])

  if (!token || !owner) {
    return <Navigate to="/login" replace />
  }

  if (owner.role !== 'OWNER') {
    return <Navigate to={getHomePathForRole(owner.role)} replace />
  }

  const handleLogout = () => {
    clearStoredAuth()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-gray-100 text-gray-900">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        items={ownerNavItems}
        subtitle="Owner Portal"
        navLabel="Owner navigation"
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
              aria-label="Open sidebar"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>
            <span className="hidden text-sm font-medium text-gray-500 sm:inline">
              CourtBook Owner Console
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold text-gray-900">
                {owner.name || 'Court Owner'}
              </p>
              <p className="text-xs text-gray-500">{owner.email}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-sm font-semibold text-green-700">
              {(owner.name || 'O').charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">
            {owner.status === 'PENDING' && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800 shadow-xs"
              >
                <svg
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                  />
                </svg>
                <p className="font-medium">
                  Your account is waiting for admin approval. You can add courts
                  after approval.
                </p>
              </div>
            )}

            <Outlet context={{ owner, setOwner }} />
          </div>
        </main>
      </div>
    </div>
  )
}
