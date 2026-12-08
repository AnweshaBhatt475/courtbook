import { useEffect, useState } from 'react'
import DataTable from '../../components/DataTable'
import Toast from '../../components/Toast'
import { getCourts, toggleCourtStatus } from '../../api/adminApi'

const PAGE_SIZE = 10

export default function AdminCourtsPage() {
  const [courts, setCourts] = useState([])
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(0)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [togglingId, setTogglingId] = useState(null)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    let cancelled = false

    getCourts({ page, size: PAGE_SIZE })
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
  }, [page, refreshKey])

  const handlePageChange = (nextPage) => {
    setLoading(true)
    setError('')
    setPage(nextPage)
  }

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRefreshKey((k) => k + 1)
  }

  const handleToggleStatus = async (court) => {
    const nextActive = court.status !== 'ACTIVE'
    setTogglingId(court.id)
    try {
      const updated = await toggleCourtStatus(court.id, nextActive)
      setCourts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      const isNowActive = updated.status === 'ACTIVE'
      setToast({
        id: Date.now(),
        type: 'success',
        message: isNowActive
          ? `${updated.name} has been restored.`
          : `${updated.name} has been taken down.`,
      })
    } catch (err) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: err.message || 'Failed to update court status.',
      })
    } finally {
      setTogglingId(null)
    }
  }

  const normalizedQuery = searchInput.trim().toLowerCase()
  const filteredCourts = normalizedQuery
    ? courts.filter(
        (court) =>
          court.name.toLowerCase().includes(normalizedQuery) ||
          court.ownerName.toLowerCase().includes(normalizedQuery) ||
          court.city.toLowerCase().includes(normalizedQuery) ||
          court.sport.toLowerCase().includes(normalizedQuery)
      )
    : courts

  const columns = [
    {
      key: 'name',
      header: 'Court Name',
      render: (court) => (
        <span className="font-medium text-gray-900">{court.name}</span>
      ),
    },
    {
      key: 'ownerName',
      header: 'Owner',
      render: (court) => (
        <span className="text-gray-700">{court.ownerName}</span>
      ),
    },
    {
      key: 'city',
      header: 'City',
      render: (court) => <span className="text-gray-600">{court.city}</span>,
    },
    {
      key: 'sport',
      header: 'Sport',
      render: (court) => (
        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
          {court.sport}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (court) => {
        const isActive = court.status === 'ACTIVE'
        return (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              isActive
                ? 'bg-green-50 text-green-700'
                : 'bg-red-50 text-red-700'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isActive ? 'bg-green-600' : 'bg-red-600'
              }`}
            />
            {isActive ? 'Active' : 'Taken Down'}
          </span>
        )
      },
    },
    {
      key: 'toggle',
      header: 'Moderation',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (court) => {
        const isActive = court.status === 'ACTIVE'
        const isBusy = togglingId === court.id

        return (
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            disabled={isBusy}
            onClick={() => handleToggleStatus(court)}
            className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              isActive
                ? 'border border-red-200 bg-white text-red-600 hover:bg-red-50'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
          >
            <span
              className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                isActive ? 'bg-green-600 justify-end' : 'bg-gray-300 justify-start'
              }`}
            >
              <span className="h-3 w-3 rounded-full bg-white shadow-xs" />
            </span>
            <span>
              {isBusy ? 'Updating...' : isActive ? 'Take down' : 'Restore'}
            </span>
          </button>
        )
      },
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Courts</h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor listed courts across cities and take down or restore listings.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
            />
          </svg>
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search court, owner, city..."
            aria-label="Search courts"
            className="w-full rounded-xl border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredCourts}
        loading={loading}
        error={error}
        onRetry={handleRetry}
        emptyTitle={normalizedQuery ? 'No matching courts' : 'No courts found'}
        emptyDescription={
          normalizedQuery
            ? `No courts on this page matched "${searchInput.trim()}".`
            : 'There are no courts registered on the platform yet.'
        }
        emptyAction={
          normalizedQuery ? (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Clear search
            </button>
          ) : null
        }
        pagination={{
          page,
          size: PAGE_SIZE,
          totalItems,
          totalPages,
          onPageChange: handlePageChange,
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
