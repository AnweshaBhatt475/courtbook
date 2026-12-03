import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StatCard from '../../components/StatCard'
import { getDashboardStats } from '../../api/adminApi'

function formatInr(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString('en-IN')}`
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    getDashboardStats()
      .then((data) => {
        if (!cancelled) {
          setStats(data)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load dashboard metrics.')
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
  }, [refreshKey])

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRefreshKey((k) => k + 1)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Overview of owners, courts, bookings, and platform revenue.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <h2 className="text-base font-semibold text-gray-900">
            Could not load dashboard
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
      ) : !loading && !stats ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center shadow-xs">
          <h2 className="text-base font-semibold text-gray-900">
            No dashboard metrics available
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Platform statistics will appear here once data is recorded.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              loading={loading}
              title="Total Owners"
              value={stats ? stats.totalOwners.toLocaleString('en-IN') : '0'}
              subtitle={
                stats
                  ? `${stats.activeOwners} active · ${stats.pendingOwners} pending`
                  : ''
              }
              icon={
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
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              }
            />

            <StatCard
              loading={loading}
              title="Total Courts"
              value={stats ? stats.totalCourts.toLocaleString('en-IN') : '0'}
              subtitle={
                stats
                  ? `${stats.activeCourts} active · ${stats.takenDownCourts} taken down`
                  : ''
              }
              icon={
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
              }
            />

            <StatCard
              loading={loading}
              title="Total Bookings"
              value={stats ? stats.totalBookings.toLocaleString('en-IN') : '0'}
              subtitle="Confirmed court slots"
              icon={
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
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              }
            />

            <StatCard
              loading={loading}
              title="Total Revenue (Rs)"
              value={stats ? formatInr(stats.totalRevenue) : 'Rs. 0'}
              subtitle="Gross booking volume"
              icon={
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
                    d="M9 8h6m-6 4h6m-6 0l5 6m-5-6h1a3 3 0 000-6H9"
                  />
                </svg>
              }
            />
          </div>

          {!loading && stats && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      Owner Verification Queue
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      {stats.pendingOwners > 0
                        ? `${stats.pendingOwners} owner application${
                            stats.pendingOwners === 1 ? '' : 's'
                          } awaiting your review.`
                        : 'All owner applications have been reviewed.'}
                    </p>
                  </div>
                  <Link
                    to="/admin/owners"
                    className="shrink-0 rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
                  >
                    Manage Owners
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-gray-900">
                      Court Moderation
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      {stats.activeCourts} active courts live on CourtBook and{' '}
                      {stats.takenDownCourts} currently taken down.
                    </p>
                  </div>
                  <Link
                    to="/admin/courts"
                    className="shrink-0 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    View Courts
                  </Link>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
