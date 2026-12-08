import { useEffect, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog'
import DataTable from '../../components/DataTable'
import Tabs from '../../components/Tabs'
import Toast from '../../components/Toast'
import {
  approveOwner,
  blockOwner,
  getOwners,
  getOwnerTabCounts,
  rejectOwner,
  unblockOwner,
} from '../../api/adminApi'

const PAGE_SIZE = 10

const OWNER_TABS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'BLOCKED', label: 'Blocked' },
]

function formatDate(isoDate) {
  if (!isoDate) return '-'
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function AdminOwnersPage() {
  const [activeTab, setActiveTab] = useState('PENDING')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(0)
  const [owners, setOwners] = useState([])
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [counts, setCounts] = useState({ PENDING: 0, ACTIVE: 0, BLOCKED: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [countsRefreshKey, setCountsRefreshKey] = useState(0)

  const [pendingAction, setPendingAction] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (searchInput === debouncedSearch) return
    const timer = setTimeout(() => {
      setLoading(true)
      setPage(0)
      setDebouncedSearch(searchInput)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchInput, debouncedSearch])

  useEffect(() => {
    let cancelled = false

    getOwnerTabCounts()
      .then((nextCounts) => {
        if (!cancelled) {
          setCounts(nextCounts)
        }
      })
      .catch(() => {
        // Tab count badges are supplemental; main list handles errors.
      })

    return () => {
      cancelled = true
    }
  }, [countsRefreshKey])

  useEffect(() => {
    let cancelled = false

    getOwners({
      status: activeTab,
      search: debouncedSearch,
      page,
      size: PAGE_SIZE,
    })
      .then((result) => {
        if (!cancelled) {
          setOwners(result.items)
          setTotalItems(result.totalItems)
          setTotalPages(result.totalPages)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load owners.')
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
  }, [activeTab, debouncedSearch, page, refreshKey])

  const handleTabChange = (nextTab) => {
    if (nextTab === activeTab) return
    setLoading(true)
    setError('')
    setPage(0)
    setActiveTab(nextTab)
  }

  const handlePageChange = (nextPage) => {
    setLoading(true)
    setError('')
    setPage(nextPage)
  }

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRefreshKey((k) => k + 1)
    setCountsRefreshKey((k) => k + 1)
  }

  const openConfirm = (type, owner) => {
    const configMap = {
      APPROVE: {
        title: 'Approve owner',
        message: `Approve ${owner.name} (${owner.email})? They will gain active access to manage their courts on CourtBook.`,
        confirmLabel: 'Approve',
        variant: 'primary',
      },
      REJECT: {
        title: 'Reject owner',
        message: `Reject ${owner.name}'s onboarding request? They will be removed from the pending queue.`,
        confirmLabel: 'Reject',
        variant: 'danger',
      },
      BLOCK: {
        title: 'Block owner',
        message: `Block ${owner.name}? They will no longer be able to access their owner dashboard.`,
        confirmLabel: 'Block',
        variant: 'danger',
      },
      UNBLOCK: {
        title: 'Unblock owner',
        message: `Unblock ${owner.name} and restore their active status?`,
        confirmLabel: 'Unblock',
        variant: 'primary',
      },
    }

    setPendingAction({
      type,
      owner,
      ...configMap[type],
    })
  }

  const handleConfirmAction = async () => {
    if (!pendingAction) return
    const { type, owner } = pendingAction
    setActionLoading(true)

    try {
      if (type === 'APPROVE') {
        await approveOwner(owner.id)
        setToast({
          id: Date.now(),
          type: 'success',
          message: `${owner.name} has been approved.`,
        })
      } else if (type === 'REJECT') {
        await rejectOwner(owner.id)
        setToast({
          id: Date.now(),
          type: 'success',
          message: `${owner.name} has been rejected.`,
        })
      } else if (type === 'BLOCK') {
        await blockOwner(owner.id)
        setToast({
          id: Date.now(),
          type: 'success',
          message: `${owner.name} has been blocked.`,
        })
      } else if (type === 'UNBLOCK') {
        await unblockOwner(owner.id)
        setToast({
          id: Date.now(),
          type: 'success',
          message: `${owner.name} has been unblocked.`,
        })
      }

      setPendingAction(null)
      setLoading(true)
      if (owners.length === 1 && page > 0) {
        setPage((prev) => prev - 1)
      } else {
        setRefreshKey((k) => k + 1)
      }
      setCountsRefreshKey((k) => k + 1)
    } catch (err) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: err.message || 'Action failed. Please try again.',
      })
    } finally {
      setActionLoading(false)
    }
  }

  const tabsWithCounts = OWNER_TABS.map((tab) => ({
    ...tab,
    count: counts[tab.key],
  }))

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (owner) => (
        <span className="font-medium text-gray-900">{owner.name}</span>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (owner) => <span className="text-gray-600">{owner.email}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (owner) => (
        <span className="whitespace-nowrap text-gray-600">
          {owner.phone || '-'}
        </span>
      ),
    },
    {
      key: 'courtsCount',
      header: 'Courts',
      render: (owner) => (
        <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
          {owner.courtsCount}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Joined Date',
      render: (owner) => (
        <span className="whitespace-nowrap text-gray-600">
          {formatDate(owner.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (owner) => {
        if (activeTab === 'PENDING') {
          return (
            <div className="inline-flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => openConfirm('APPROVE', owner)}
                className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => openConfirm('REJECT', owner)}
                className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Reject
              </button>
            </div>
          )
        }

        if (activeTab === 'ACTIVE') {
          return (
            <button
              type="button"
              onClick={() => openConfirm('BLOCK', owner)}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
            >
              Block
            </button>
          )
        }

        return (
          <button
            type="button"
            onClick={() => openConfirm('UNBLOCK', owner)}
            className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700"
          >
            Unblock
          </button>
        )
      },
    },
  ]

  const emptyTitle = debouncedSearch
    ? 'No matching owners'
    : `No ${activeTab.toLowerCase()} owners`

  const emptyDescription = debouncedSearch
    ? `No owners matched "${debouncedSearch}" in the ${activeTab.toLowerCase()} tab.`
    : `There are currently no owners with ${activeTab.toLowerCase()} status.`

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Owners</h1>
        <p className="mt-1 text-sm text-gray-500">
          Review pending applications and manage active or blocked court owners.
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          tabs={tabsWithCounts}
          activeKey={activeTab}
          onChange={handleTabChange}
        />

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
            placeholder="Search by name or email..."
            aria-label="Search owners by name or email"
            className="w-full rounded-xl border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={owners}
        loading={loading}
        error={error}
        onRetry={handleRetry}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        emptyAction={
          debouncedSearch ? (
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

      <ConfirmDialog
        isOpen={Boolean(pendingAction)}
        title={pendingAction?.title || ''}
        message={pendingAction?.message || ''}
        confirmLabel={pendingAction?.confirmLabel || 'Confirm'}
        variant={pendingAction?.variant || 'primary'}
        loading={actionLoading}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
