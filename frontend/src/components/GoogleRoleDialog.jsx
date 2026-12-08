import { useEffect } from 'react'

export default function GoogleRoleDialog({
  isOpen,
  loading = false,
  onSelectRole,
  onCancel,
}) {
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, loading, onCancel])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-role-dialog-title"
      onClick={() => {
        if (!loading) onCancel()
      }}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h3
          id="google-role-dialog-title"
          className="text-lg font-semibold text-gray-900"
        >
          Continue as
        </h3>
        <p className="mt-1.5 text-sm text-gray-600">
          Choose how you want to use CourtBook with your Google account.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => onSelectRole('CUSTOMER')}
            className="flex flex-col items-start rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition-colors hover:border-green-600 hover:bg-green-50/50 disabled:opacity-60"
          >
            <span className="text-sm font-semibold text-gray-900">
              Customer
            </span>
            <span className="text-xs text-gray-500">
              Browse courts and book playing slots
            </span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => onSelectRole('OWNER')}
            className="flex flex-col items-start rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition-colors hover:border-green-600 hover:bg-green-50/50 disabled:opacity-60"
          >
            <span className="text-sm font-semibold text-gray-900">
              Court Owner
            </span>
            <span className="text-xs text-gray-500">
              List and manage your sports venues
            </span>
          </button>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
