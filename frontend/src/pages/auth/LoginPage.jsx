import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import GoogleRoleDialog from '../../components/GoogleRoleDialog'
import GoogleSignInButton from '../../components/GoogleSignInButton'
import Toast from '../../components/Toast'
import {
  getHomePathForRole,
  getStoredAuth,
  googleLogin,
  isGoogleSignInEnabled,
  loginUser,
} from '../../api/authApi'

export default function LoginPage() {
  const navigate = useNavigate()
  const { user, token } = getStoredAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [googleLoading, setGoogleLoading] = useState(false)
  const [pendingGoogleToken, setPendingGoogleToken] = useState(null)
  const [toast, setToast] = useState(null)

  if (token && user?.role) {
    return <Navigate to={getHomePathForRole(user.role)} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.')
      return
    }

    setSubmitting(true)
    try {
      const auth = await loginUser({ email, password })
      navigate(getHomePathForRole(auth.user?.role), { replace: true })
    } catch (err) {
      setError(err.message || 'Failed to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleCredential = async (idToken) => {
    setError('')
    setGoogleLoading(true)
    try {
      const auth = await googleLogin({ idToken })
      navigate(getHomePathForRole(auth.user?.role), { replace: true })
    } catch (err) {
      if (err.status === 409 && err.code === 'ROLE_REQUIRED') {
        setPendingGoogleToken(idToken)
      } else {
        setToast({
          id: Date.now(),
          type: 'error',
          message: err.message || 'Google sign-in failed.',
        })
      }
    } finally {
      setGoogleLoading(false)
    }
  }

  const handleSelectGoogleRole = async (role) => {
    if (!pendingGoogleToken) return
    setGoogleLoading(true)
    try {
      const auth = await googleLogin({ idToken: pendingGoogleToken, role })
      setPendingGoogleToken(null)
      navigate(getHomePathForRole(auth.user?.role), { replace: true })
    } catch (err) {
      setPendingGoogleToken(null)
      setToast({
        id: Date.now(),
        type: 'error',
        message: err.message || 'Google sign-in failed.',
      })
    } finally {
      setGoogleLoading(false)
    }
  }

  const isBusy = submitting || googleLoading

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-600 text-base font-bold text-white shadow-xs">
            CB
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">CourtBook</h1>
            <p className="text-sm text-gray-500">Court Booking Platform</p>
          </div>
        </div>

        <div className="mt-6">
          <h2 className="text-lg font-semibold text-gray-900">
            Sign in to your account
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Sign in as a customer, court owner, or admin.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {isGoogleSignInEnabled && (
          <div className="mt-6 space-y-5">
            <GoogleSignInButton
              onCredential={handleGoogleCredential}
              disabled={isBusy}
            />

            <div className="relative flex items-center">
              <div className="grow border-t border-gray-200" />
              <span className="mx-3 shrink text-xs text-gray-400">
                or with email and password
              </span>
              <div className="grow border-t border-gray-200" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700"
            >
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="mt-2 w-full rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-gray-50 px-4 py-3 text-center text-xs text-gray-600">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-green-600 hover:text-green-700"
          >
            Create an account
          </Link>
        </div>
      </div>

      <GoogleRoleDialog
        isOpen={Boolean(pendingGoogleToken)}
        loading={googleLoading}
        onSelectRole={handleSelectGoogleRole}
        onCancel={() => setPendingGoogleToken(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
