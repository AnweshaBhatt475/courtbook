import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import CourtFormModal from '../../components/CourtFormModal'
import DataTable from '../../components/DataTable'
import Toast from '../../components/Toast'
import {
  createOwnerCourt,
  getOwnerCourt,
  getOwnerCourts,
  updateOwnerCourt,
} from '../../api/ownerApi'

const PAGE_SIZE = 10

export default function OwnerCourtsPage() {
  const { owner } = useOutletContext() || {}
  const isPending = owner?.status === 'PENDING'

  const [courts, setCourts] = useState([])
  const [page, setPage] = useState(0)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)
  const [editingCourt, setEditingCourt] = useState(null)
  const [loadingEditId, setLoadingEditId] = useState(null)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    let cancelled = false

    getOwnerCourts({ page, size: PAGE_SIZE })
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
          setError(err.message || 'Unable to load your courts.')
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

  const handleOpenAdd = () => {
    setEditingCourt(null)
    setModalOpen(true)
  }

  const handleOpenEdit = async (court) => {
    setLoadingEditId(court.id)
    try {
      const freshCourt = await getOwnerCourt(court.id)
      setEditingCourt(freshCourt)
      setModalOpen(true)
    } catch (err) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: err.message || 'Unable to load court details.',
      })
    } finally {
      setLoadingEditId(null)
    }
  }

  const handleSaveCourt = async (values) => {
    if (editingCourt?.id) {
      const updated = await updateOwnerCourt(editingCourt.id, values)
      setModalOpen(false)
      setEditingCourt(null)
      setToast({
        id: Date.now(),
        type: 'success',
        message: `${updated.name} has been updated.`,
      })
    } else {
      const created = await createOwnerCourt(values)
      setModalOpen(false)
      setEditingCourt(null)
      setToast({
        id: Date.now(),
        type: 'success',
        message: `${created.name} has been added.`,
      })
    }

    setLoading(true)
    if (!editingCourt?.id && page !== 0) {
      setPage(0)
    } else {
      setRefreshKey((k) => k + 1)
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Name',
      render: (court) => (
        <span className="font-medium text-gray-900">{court.name}</span>
      ),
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
      key: 'city',
      header: 'City',
      render: (court) => <span className="text-gray-600">{court.city}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (court) => (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            court.active
              ? 'bg-green-50 text-green-700'
              : 'bg-red-50 text-red-700'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              court.active ? 'bg-green-600' : 'bg-red-600'
            }`}
          />
          {court.active ? 'Live' : 'Taken down'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (court) => (
        <div className="inline-flex items-center justify-end gap-2">
          <Link
            to={`/owner/courts/${court.id}/slots`}
            className="rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100"
          >
            Timings
          </Link>
          <button
            type="button"
            disabled={loadingEditId === court.id}
            onClick={() => handleOpenEdit(court)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            {loadingEditId === court.id ? 'Loading...' : 'Edit'}
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Courts</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your court listings and keep venue details up to date.
          </p>
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={handleOpenAdd}
          title={
            isPending
              ? 'Your account is waiting for admin approval'
              : 'Add a new court'
          }
          className="inline-flex items-center justify-center rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add Court
        </button>
      </div>

      <DataTable
        columns={columns}
        data={courts}
        loading={loading}
        error={error}
        onRetry={handleRetry}
        emptyTitle="No courts listed yet"
        emptyDescription={
          isPending
            ? 'You can add your first court once an admin approves your account.'
            : 'Add your first court so customers can discover your venue.'
        }
        emptyAction={
          !isPending ? (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
            >
              Add Court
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

      {modalOpen && (
        <CourtFormModal
          key={editingCourt?.id || 'new'}
          court={editingCourt}
          onClose={() => {
            setModalOpen(false)
            setEditingCourt(null)
          }}
          onSave={handleSaveCourt}
          onErrorToast={(message) =>
            setToast({
              id: Date.now(),
              type: 'error',
              message,
            })
          }
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
