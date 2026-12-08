import { useEffect, useState } from 'react'

const SPORT_OPTIONS = [
  'Football',
  'Cricket',
  'Badminton',
  'Tennis',
  'Basketball',
]

function buildInitialValues(court) {
  return {
    name: court?.name || '',
    sport: court?.sport || 'Badminton',
    city: court?.city || '',
    address: court?.address || '',
    description: court?.description || '',
    imageUrl: court?.imageUrl || '',
  }
}

export default function CourtFormModal({
  court = null,
  onClose,
  onSave,
  onErrorToast,
}) {
  const [values, setValues] = useState(() => buildInitialValues(court))
  const [fieldErrors, setFieldErrors] = useState({})
  const [generalError, setGeneralError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [submitting, onClose])

  const isEdit = Boolean(court?.id)
  const sportChoices =
    values.sport && !SPORT_OPTIONS.includes(values.sport)
      ? [values.sport, ...SPORT_OPTIONS]
      : SPORT_OPTIONS

  const handleChange = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }))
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
    setFieldErrors({})
    setGeneralError('')
    setSubmitting(true)

    try {
      await onSave(values)
    } catch (err) {
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors)
      } else if (err.code === 'OWNER_NOT_APPROVED') {
        onErrorToast?.(err.message)
        setGeneralError(err.message)
      } else {
        onErrorToast?.(err.message || 'Failed to save court.')
        setGeneralError(err.message || 'Failed to save court.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="court-form-title"
      onClick={() => {
        if (!submitting) onClose()
      }}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2
            id="court-form-title"
            className="text-lg font-semibold text-gray-900"
          >
            {isEdit ? 'Edit Court' : 'Add Court'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            aria-label="Close modal"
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
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {generalError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {generalError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="court-name"
              className="block text-sm font-medium text-gray-700"
            >
              Court name
            </label>
            <input
              id="court-name"
              type="text"
              value={values.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="SmashZone Badminton Hall"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="court-sport"
                className="block text-sm font-medium text-gray-700"
              >
                Sport
              </label>
              <select
                id="court-sport"
                value={values.sport}
                onChange={(e) => handleChange('sport', e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
              >
                {sportChoices.map((sport) => (
                  <option key={sport} value={sport}>
                    {sport}
                  </option>
                ))}
              </select>
              {fieldErrors.sport && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.sport}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="court-city"
                className="block text-sm font-medium text-gray-700"
              >
                City
              </label>
              <input
                id="court-city"
                type="text"
                value={values.city}
                onChange={(e) => handleChange('city', e.target.value)}
                placeholder="Bengaluru"
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
              {fieldErrors.city && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.city}</p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="court-address"
              className="block text-sm font-medium text-gray-700"
            >
              Address
            </label>
            <input
              id="court-address"
              type="text"
              value={values.address}
              onChange={(e) => handleChange('address', e.target.value)}
              placeholder="HSR Layout Sector 2"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.address && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.address}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="court-description"
              className="block text-sm font-medium text-gray-700"
            >
              Description
            </label>
            <textarea
              id="court-description"
              rows={3}
              value={values.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Indoor wooden courts with floodlights and parking."
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="court-imageUrl"
              className="block text-sm font-medium text-gray-700"
            >
              Image URL
            </label>
            <input
              id="court-imageUrl"
              type="url"
              value={values.imageUrl}
              onChange={(e) => handleChange('imageUrl', e.target.value)}
              placeholder="https://example.com/court.jpg"
              className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
            />
            {fieldErrors.imageUrl && (
              <p className="mt-1 text-xs text-red-600">
                {fieldErrors.imageUrl}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2 disabled:opacity-60"
            >
              {submitting
                ? 'Saving...'
                : isEdit
                  ? 'Save Changes'
                  : 'Create Court'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
