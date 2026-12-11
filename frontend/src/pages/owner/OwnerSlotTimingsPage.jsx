import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import Toast from '../../components/Toast'
import {
  getCourtSlotTemplates,
  getOwnerCourt,
  replaceCourtSlotTemplates,
} from '../../api/ownerApi'

const DAYS = [
  { value: 1, short: 'Mon', full: 'Monday' },
  { value: 2, short: 'Tue', full: 'Tuesday' },
  { value: 3, short: 'Wed', full: 'Wednesday' },
  { value: 4, short: 'Thu', full: 'Thursday' },
  { value: 5, short: 'Fri', full: 'Friday' },
  { value: 6, short: 'Sat', full: 'Saturday' },
  { value: 7, short: 'Sun', full: 'Sunday' },
]

// Hourly slots inside the 05:00 - 23:00 operating window (05:00-06:00 through 22:00-23:00)
const SLOT_HOURS = Array.from({ length: 18 }, (_, i) => i + 5)
const END_HOURS = Array.from({ length: 18 }, (_, i) => i + 6)

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`
}

function formatApiTime(hour) {
  return `${String(hour).padStart(2, '0')}:00:00`
}

function parseStartHour(timeStr) {
  if (!timeStr) return null
  const hour = Number.parseInt(String(timeStr).slice(0, 2), 10)
  return Number.isNaN(hour) ? null : hour
}

function templatesToMap(templates) {
  const next = {}
  for (const item of templates) {
    if (item.active === false) continue
    const hour = parseStartHour(item.startTime)
    if (hour === null || hour < 5 || hour > 22) continue
    const key = `${item.dayOfWeek}-${hour}`
    next[key] = Number((item.pricePaise / 100).toFixed(2))
  }
  return next
}

function formatRs(value) {
  const num = Number(value)
  if (Number.isNaN(num)) return '0'
  return Number.isInteger(num) ? String(num) : num.toFixed(2)
}

export default function OwnerSlotTimingsPage() {
  const { courtId } = useParams()
  const { owner } = useOutletContext() || {}
  const isPending = owner?.status === 'PENDING'

  const [court, setCourt] = useState(null)
  const [slotsMap, setSlotsMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const [selectedDays, setSelectedDays] = useState([1, 2, 3, 4, 5])
  const [startHour, setStartHour] = useState(6)
  const [endHour, setEndHour] = useState(22)
  const [quickPriceRs, setQuickPriceRs] = useState('500')

  const [editingKey, setEditingKey] = useState(null)
  const [editingPrice, setEditingPrice] = useState('')

  useEffect(() => {
    let cancelled = false

    Promise.all([getOwnerCourt(courtId), getCourtSlotTemplates(courtId)])
      .then(([courtData, templates]) => {
        if (cancelled) return
        setCourt(courtData)
        setSlotsMap(templatesToMap(templates))
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Unable to load slot timings.')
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
  }, [courtId, refreshKey])

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRefreshKey((k) => k + 1)
  }

  const toggleDaySelection = (dayValue) => {
    setSelectedDays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    )
  }

  const getDefaultPriceRs = () => {
    const parsed = Number(quickPriceRs)
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 10000) {
      return Number(parsed.toFixed(2))
    }
    return 500
  }

  const handleApplyQuickFill = (event) => {
    event.preventDefault()

    if (selectedDays.length === 0) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: 'Select at least one day to apply timings.',
      })
      return
    }

    if (endHour <= startHour) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: 'End hour must be later than start hour.',
      })
      return
    }

    const parsedPrice = Number(quickPriceRs)
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1 || parsedPrice > 10000) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: 'Price must be between Rs. 1 and Rs. 10,000.',
      })
      return
    }

    const normalizedPrice = Number(parsedPrice.toFixed(2))
    setSlotsMap((prev) => {
      const next = { ...prev }
      for (const day of selectedDays) {
        for (let hour = startHour; hour < endHour; hour += 1) {
          next[`${day}-${hour}`] = normalizedPrice
        }
      }
      return next
    })
    setEditingKey(null)
  }

  const handleCopyMondayToAll = () => {
    const mondayHours = {}
    for (const hour of SLOT_HOURS) {
      const price = slotsMap[`1-${hour}`]
      if (price !== undefined) {
        mondayHours[hour] = price
      }
    }

    setSlotsMap(() => {
      const next = {}
      for (const day of DAYS) {
        for (const [hour, price] of Object.entries(mondayHours)) {
          next[`${day.value}-${hour}`] = price
        }
      }
      return next
    })
    setEditingKey(null)
    setToast({
      id: Date.now(),
      type: 'success',
      message: 'Copied Monday timings to all days.',
    })
  }

  const handleTurnOnCell = (key) => {
    const fallbackPrice = getDefaultPriceRs()
    setSlotsMap((prev) => ({
      ...prev,
      [key]: fallbackPrice,
    }))
  }

  const handleTurnOffCell = (key) => {
    setSlotsMap((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
    if (editingKey === key) {
      setEditingKey(null)
    }
  }

  const handleStartEditPrice = (key, currentPrice) => {
    setEditingKey(key)
    setEditingPrice(String(currentPrice))
  }

  const handleCommitPrice = (key) => {
    const parsed = Number(editingPrice)
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 10000) {
      setToast({
        id: Date.now(),
        type: 'error',
        message: 'Slot price must be between Rs. 1 and Rs. 10,000.',
      })
      setEditingKey(null)
      return
    }

    setSlotsMap((prev) => ({
      ...prev,
      [key]: Number(parsed.toFixed(2)),
    }))
    setEditingKey(null)
  }

  const handleSave = async () => {
    const payload = []
    for (const day of DAYS) {
      for (const hour of SLOT_HOURS) {
        const key = `${day.value}-${hour}`
        const priceRs = slotsMap[key]
        if (priceRs === undefined) continue
        payload.push({
          dayOfWeek: day.value,
          startTime: formatApiTime(hour),
          endTime: formatApiTime(hour + 1),
          pricePaise: Math.round(Number(priceRs) * 100),
        })
      }
    }

    setSaving(true)
    try {
      const saved = await replaceCourtSlotTemplates(courtId, payload)
      setSlotsMap(templatesToMap(saved))
      setToast({
        id: Date.now(),
        type: 'success',
        message: 'Slot timings saved successfully.',
      })
    } catch (err) {
      const fieldErrorText = err.fieldErrors
        ? Object.values(err.fieldErrors).filter(Boolean).join(', ')
        : ''
      setToast({
        id: Date.now(),
        type: 'error',
        message: fieldErrorText || err.message || 'Failed to save slot timings.',
      })
    } finally {
      setSaving(false)
    }
  }

  const activeSlotsCount = Object.keys(slotsMap).length

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-gray-200" />
        <div className="h-28 animate-pulse rounded-xl border border-gray-200 bg-white p-5" />
        <div className="h-96 animate-pulse rounded-xl border border-gray-200 bg-white p-5" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-8 text-center shadow-xs">
        <h2 className="text-base font-semibold text-gray-900">
          Failed to load slot timings
        </h2>
        <p className="mt-1 text-sm text-gray-500">{error}</p>
        <div className="mt-4 flex items-center justify-center gap-3">
          <Link
            to="/owner/courts"
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to My Courts
          </Link>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/owner/courts"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 hover:text-green-800"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Back to My Courts
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Slot Timings{court ? ` — ${court.name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure weekly hourly slots (05:00 to 23:00) and pricing in Rs.
            Click an empty cell to turn it on, or click an active price to edit
            it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyMondayToAll}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Copy Monday to all days
          </button>
          <button
            type="button"
            disabled={isPending || saving}
            onClick={handleSave}
            title={
              isPending
                ? 'Your account is waiting for admin approval'
                : 'Save weekly slot timings'
            }
            className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? 'Saving...' : `Save timings (${activeSlotsCount})`}
          </button>
        </div>
      </div>

      <form
        onSubmit={handleApplyQuickFill}
        className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-gray-500">
              Quick Fill Days
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const checked = selectedDays.includes(day.value)
                return (
                  <label
                    key={day.value}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      checked
                        ? 'border-green-600 bg-green-50 text-green-700'
                        : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDaySelection(day.value)}
                      className="h-3.5 w-3.5 accent-green-600"
                    />
                    <span>{day.short}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:items-end">
            <div>
              <label
                htmlFor="quick-start-hour"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                Start hour
              </label>
              <select
                id="quick-start-hour"
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
              >
                {SLOT_HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {formatHourLabel(hour)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="quick-end-hour"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                End hour
              </label>
              <select
                id="quick-end-hour"
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
              >
                {END_HOURS.map((hour) => (
                  <option key={hour} value={hour}>
                    {formatHourLabel(hour)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="quick-price-rs"
                className="block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                Price (Rs)
              </label>
              <input
                id="quick-price-rs"
                type="number"
                min="1"
                max="10000"
                step="1"
                value={quickPriceRs}
                onChange={(e) => setQuickPriceRs(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
              />
            </div>

            <button
              type="submit"
              className="self-end rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
            >
              Apply
            </button>
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="sticky left-0 z-10 border-b border-r border-gray-200 bg-gray-50 px-4 py-3 whitespace-nowrap">
                  Time
                </th>
                {DAYS.map((day) => (
                  <th
                    key={day.value}
                    className="min-w-[104px] border-b border-gray-200 px-2.5 py-3 text-center"
                  >
                    {day.full}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {SLOT_HOURS.map((hour) => (
                <tr key={hour} className="hover:bg-gray-50/60">
                  <td className="sticky left-0 z-10 border-r border-gray-200 bg-white px-4 py-2 font-medium text-gray-700 whitespace-nowrap">
                    {formatHourLabel(hour)} - {formatHourLabel(hour + 1)}
                  </td>

                  {DAYS.map((day) => {
                    const key = `${day.value}-${hour}`
                    const priceRs = slotsMap[key]
                    const isOn = priceRs !== undefined
                    const isEditing = editingKey === key

                    return (
                      <td key={key} className="p-1.5 text-center">
                        {!isOn ? (
                          <button
                            type="button"
                            onClick={() => handleTurnOnCell(key)}
                            aria-label={`Enable ${day.full} ${formatHourLabel(hour)}`}
                            className="flex h-9 w-full items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50/50 text-gray-400 transition-colors hover:border-green-500 hover:bg-green-50/40 hover:text-green-700"
                          >
                            Off
                          </button>
                        ) : isEditing ? (
                          <input
                            type="number"
                            min="1"
                            max="10000"
                            step="1"
                            autoFocus
                            value={editingPrice}
                            onChange={(e) => setEditingPrice(e.target.value)}
                            onBlur={() => handleCommitPrice(key)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleCommitPrice(key)
                              } else if (e.key === 'Escape') {
                                setEditingKey(null)
                              }
                            }}
                            aria-label={`Edit price in Rs for ${day.full} ${formatHourLabel(hour)}`}
                            className="h-9 w-full rounded-lg border border-green-600 bg-white px-2 text-center text-xs font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-600/20"
                          />
                        ) : (
                          <div className="flex h-9 w-full items-center justify-between rounded-lg border border-green-200 bg-green-50 px-2 text-green-800">
                            <button
                              type="button"
                              onClick={() => handleStartEditPrice(key, priceRs)}
                              title="Click to edit price"
                              className="flex-1 text-left font-semibold hover:underline"
                            >
                              Rs. {formatRs(priceRs)}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTurnOffCell(key)}
                              title="Turn off slot"
                              aria-label={`Turn off ${day.full} ${formatHourLabel(hour)}`}
                              className="ml-1 rounded p-0.5 text-green-700/70 hover:bg-green-100 hover:text-red-600"
                            >
                              <svg
                                className="h-3.5 w-3.5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                                strokeWidth={2.2}
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M6 18L18 6M6 6l12 12"
                                />
                              </svg>
                            </button>
                          </div>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
