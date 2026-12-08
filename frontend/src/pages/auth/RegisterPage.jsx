import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import GoogleSignInButton from '../../components/GoogleSignInButton'
import Toast from '../../components/Toast'
import {
  getHomePathForRole,
  getStoredAuth,
  googleLogin,
  isGoogleSignInEnabled,
  registerUser,
} from '../../api/authApi'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { user, token } = getStoredAuth()

  const [role, setRole] = useState('CUSTOMER')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [toast, setToast] = useState(null)

  if (token && user?.role) {
    return <Navigate to={getHomePathForRole(user.role)} replace />
  }

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setFieldErrors({})
    setSubmitting(true)

    try {
      const auth = await registerUser({
        name,
        email,
        phone,
        password,
        role,
      })
      navigate(getHomePathForRole(auth.user?.role), { replace: true })
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors)
      } else {
        setError(err.message || 'Registration failed. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleCredential = async (idToken) => {
    setError('')
    setFieldErrors({})
    setGoogleLoading(true)
    try {
      const auth = await googleLogin({ idToken, role })
      navigate(getHomePathForRole(auth.user?.role), { replace: true })
    } catch (err) {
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
            <p className="text-sm text-gray-500">Create your account</p>
          </div>
        </div>

        <div className="mt-6">
          <h2 className="text-lg font-semibold text-gray-900">Get started</h2>
          <p className="mt-1 text-sm text-gray-500">
            Book sports courts or list your venue on CourtBook.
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

        <div className="mt-6">
          <span className="block text-sm font-medium text-gray-700">
            Account type
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => {
                setRole('CUSTOMER')
                clearFieldError('role')
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                role === 'CUSTOMER'
                  ? 'bg-white text-green-700 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              I am a Customer
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('OWNER')
                clearFieldError('role')
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                role === 'OWNER'
                  ? 'bg-white text-green-700 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              I am a Court Owner
            </button>
          </div>
          {fieldErrors.role && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.role}</p>
          )}
        </div>

        {isGoogleSignInEnabled && (
          <div className="mt-5 space-y-5">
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
              htmlFor="name"
              className="block text-sm font-medium text-gray-700"
            >
              Full name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clearFieldError('name')
              }}
              placeholder="Ravi Kumar"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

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
              onChange={(e) => {
                setEmail(e.target.value)
                clearFieldError('email')
              }}
              placeholder="ravi@example.com"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-medium text-gray-700"
            >
              Phone number
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value)
                clearFieldError('phone')
              }}
              placeholder="9876543210"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.phone && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>
            )}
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
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                clearFieldError('password')
              }}
              placeholder="At least 8 characters with a letter and digit"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="mt-2 w-full rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <div className="mt-6 rounded-xl bg-gray-50 px-4 py-3 text-center text-xs text-gray-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-green-600 hover:text-green-700"
          >
            Sign in
          </Link>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
