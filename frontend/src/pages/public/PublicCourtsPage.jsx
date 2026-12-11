import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  clearStoredAuth,
  getHomePathForRole,
  getStoredAuth,
} from '../../api/authApi'
import { getPublicCourts } from '../../api/publicApi'

const PAGE_SIZE = 9
const SPORT_OPTIONS = [
  'Football',
  'Cricket',
  'Badminton',
  'Tennis',
  'Basketball',
]

function CourtImage({ imageUrl, name, sport }) {
  const [failed, setFailed] = useState(false)

  if (!imageUrl || failed) {
    return (
      <div className="flex h-44 w-full flex-col items-center justify-center bg-green-50 text-green-700">
        <svg
          className="h-10 w-10 text-green-600/70"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.6}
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
        <span className="mt-2 text-xs font-medium text-green-700/80">
          {sport}
        </span>
      </div>
    )
  }

  return (
    <img
      src={imageUrl}
      alt={name}
      onError={() => setFailed(true)}
      className="h-44 w-full object-cover"
    />
  )
}

export default function PublicCourtsPage() {
  const navigate = useNavigate()
  const { user, token } = getStoredAuth()

  const [cityInput, setCityInput] = useState('')
  const [debouncedCity, setDebouncedCity] = useState('')
  const [sport, setSport] = useState('')
  const [page, setPage] = useState(0)
  const [courts, setCourts] = useState([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    if (cityInput === debouncedCity) return
    const timer = setTimeout(() => {
      setLoading(true)
      setPage(0)
      setDebouncedCity(cityInput)
    }, 400)
    return () => clearTimeout(timer)
  }, [cityInput, debouncedCity])

  useEffect(() => {
    let cancelled = false

    getPublicCourts({
      city: debouncedCity,
      sport,
      page,
      size: PAGE_SIZE,
    })
      .then((result) => {
        if (!cancelled) {
          setCourts(result.items)
          setTotalItems(result.totalItems)
          setTotalPages(result.totalPages)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load courts.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [debouncedCity, sport, page, refreshKey])

  const handleSportChange = (nextSport) => {
    setLoading(true)
    setError('')
    setPage(0)
    setSport(nextSport)
  }

  const handleClearFilters = () => {
    setLoading(true)
    setError('')
    setPage(0)
    setCityInput('')
    setDebouncedCity('')
    setSport('')
  }

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRefreshKey((k) => k + 1)
  }

  const handleLogout = () => {
    clearStoredAuth()
    navigate('/login', { replace: true })
  }

  const hasActiveFilters = Boolean(debouncedCity.trim() || sport)
  const startItem = totalItems > 0 ? page * PAGE_SIZE + 1 : 0
  const endItem = totalItems > 0 ? Math.min((page + 1) * PAGE_SIZE, totalItems) : 0

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-600 font-bold text-white shadow-xs">
              CB
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-gray-900">
                CourtBook
              </p>
              <p className="text-xs text-gray-500">Explore Courts</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {token && user ? (
              <>
                {user.role !== 'CUSTOMER' && (
                  <Link
                    to={getHomePathForRole(user.role)}
                    className="rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Go to Console
                  </Link>
                )}
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold text-gray-900">
                    {user.name}
                  </p>
                  <p className="text-xs text-gray-500">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-green-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-700"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Available Courts</h1>
          <p className="mt-1 text-sm text-gray-500">
            Browse verified sports venues across cities and filter by sport.
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-xs sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="filter-city"
              className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              City
            </label>
            <input
              id="filter-city"
              type="search"
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="Filter by city (e.g. Bengaluru, Hyderabad)..."
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
          </div>

          <div className="w-full sm:w-56">
            <label
              htmlFor="filter-sport"
              className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              Sport
            </label>
            <select
              id="filter-sport"
              value={sport}
              onChange={(e) => handleSportChange(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-900 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            >
              <option value="">All sports</option>
              {SPORT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Clear filters
            </button>
          )}
        </div>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-white p-8 text-center shadow-xs">
            <h2 className="text-base font-semibold text-gray-900">
              Failed to load courts
            </h2>
            <p className="mt-1 text-sm text-gray-500">{error}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`court-skeleton-${idx}`}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs animate-pulse"
              >
                <div className="h-44 w-full bg-gray-200" />
                <div className="space-y-2.5 p-5">
                  <div className="h-5 w-2/3 rounded bg-gray-200" />
                  <div className="h-4 w-24 rounded-full bg-gray-100" />
                  <div className="h-4 w-1/2 rounded bg-gray-100" />
                </div>
              </div>
            ))}
          </div>
        ) : courts.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-12 text-center shadow-xs">
            <h2 className="text-base font-semibold text-gray-900">
              No courts found
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {hasActiveFilters
                ? 'Try adjusting or clearing your city and sport filters.'
                : 'There are no live courts available right now.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {courts.map((court) => (
                <Link
                  key={court.id}
                  to={`/courts/${court.id}`}
                  className="block overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs transition-shadow hover:shadow-md focus:outline-none focus:ring-2 focus:ring-green-600/30"
                >
                  <CourtImage
                    imageUrl={court.imageUrl}
                    name={court.name}
                    sport={court.sport}
                  />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-semibold text-gray-900">
                        {court.name}
                      </h2>
                      <span className="shrink-0 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700">
                        {court.sport}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-medium text-gray-600">
                      {court.city}
                    </p>
                    {court.address && (
                      <p className="mt-1 truncate text-xs text-gray-500">
                        {court.address}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>

            {totalItems > 0 && (
              <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white px-5 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-gray-600">
                  Showing{' '}
                  <span className="font-semibold text-gray-900">
                    {startItem}
                  </span>
                  {' - '}
                  <span className="font-semibold text-gray-900">{endItem}</span>{' '}
                  of{' '}
                  <span className="font-semibold text-gray-900">
                    {totalItems}
                  </span>
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 0}
                    onClick={() => {
                      setLoading(true)
                      setPage((p) => p - 1)
                    }}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <span className="px-2 text-xs font-medium text-gray-600">
                    Page {page + 1} of {Math.max(1, totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page + 1 >= totalPages}
                    onClick={() => {
                      setLoading(true)
                      setPage((p) => p + 1)
                    }}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
