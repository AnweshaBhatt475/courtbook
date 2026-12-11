import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  clearStoredAuth,
  getHomePathForRole,
  getStoredAuth,
} from '../../api/authApi'
import { getCourtAvailability, getPublicCourt } from '../../api/publicApi'

function getNext7DaysIst() {
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  const [year, month, day] = todayStr.split('-').map(Number)
  const baseUtc = Date.UTC(year, month - 1, day)

  return Array.from({ length: 7 }, (_, offset) => {
    const dt = new Date(baseUtc + offset * 86_400_000)
    const iso = dt.toISOString().slice(0, 10)
    const weekday =
      offset === 0
        ? 'Today'
        : dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })
    const dayNum = dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      timeZone: 'UTC',
    })
    const monthShort = dt.toLocaleDateString('en-IN', {
      month: 'short',
      timeZone: 'UTC',
    })
    const fullLabel = dt.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
    return { iso, weekday, dayNum, monthShort, fullLabel }
  })
}

function formatHour12(hour24) {
  const suffix = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return { hour12, suffix }
}

function formatSlotRange(startTime, endTime) {
  const startHour = Number.parseInt(String(startTime).slice(0, 2), 10)
  const endHour = Number.parseInt(String(endTime).slice(0, 2), 10)
  if (Number.isNaN(startHour) || Number.isNaN(endHour)) {
    return `${startTime} - ${endTime}`
  }
  const start = formatHour12(startHour)
  const end = formatHour12(endHour)
  if (start.suffix === end.suffix) {
    return `${start.hour12}-${end.hour12} ${end.suffix}`
  }
  return `${start.hour12} ${start.suffix}-${end.hour12} ${end.suffix}`
}

function formatPaiseAsRs(pricePaise) {
  const rupees = Number(pricePaise || 0) / 100
  return `Rs. ${rupees.toLocaleString('en-IN', {
    maximumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
  })}`
}

function CourtBannerImage({ imageUrl, name, sport }) {
  const [failed, setFailed] = useState(false)

  if (!imageUrl || failed) {
    return (
      <div className="flex h-56 w-full flex-col items-center justify-center bg-green-50 text-green-700 sm:h-64">
        <svg
          className="h-12 w-12 text-green-600/70"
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
        <span className="mt-2 text-sm font-medium text-green-700/80">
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
      className="h-56 w-full object-cover sm:h-64"
    />
  )
}

export default function PublicCourtDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, token } = getStoredAuth()

  const [days] = useState(() => getNext7DaysIst())
  const [selectedDate, setSelectedDate] = useState(() => getNext7DaysIst()[0].iso)

  const [court, setCourt] = useState(null)
  const [courtLoading, setCourtLoading] = useState(true)
  const [courtError, setCourtError] = useState('')
  const [courtRefreshKey, setCourtRefreshKey] = useState(0)

  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(true)
  const [slotsError, setSlotsError] = useState('')
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0)

  const [selectedSlot, setSelectedSlot] = useState(null)

  useEffect(() => {
    let cancelled = false

    getPublicCourt(id)
      .then((data) => {
        if (!cancelled) {
          setCourt(data)
          setCourtError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCourtError(err.message || 'Unable to load court details.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCourtLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [id, courtRefreshKey])

  useEffect(() => {
    let cancelled = false

    getCourtAvailability(id, selectedDate)
      .then((data) => {
        if (!cancelled) {
          setSlots(data.slots)
          setSlotsError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSlotsError(err.message || 'Unable to load slot availability.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSlotsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [id, selectedDate, slotsRefreshKey])

  const handleSelectDate = (isoDate) => {
    if (isoDate === selectedDate) return
    setSelectedDate(isoDate)
    setSelectedSlot(null)
    setSlotsLoading(true)
    setSlotsError('')
  }

  const handleRetryCourt = () => {
    setCourtLoading(true)
    setCourtError('')
    setCourtRefreshKey((k) => k + 1)
  }

  const handleRetrySlots = () => {
    setSlotsLoading(true)
    setSlotsError('')
    setSlotsRefreshKey((k) => k + 1)
  }

  const handleLogout = () => {
    clearStoredAuth()
    navigate('/login', { replace: true })
  }

  const selectedDayInfo = days.find((d) => d.iso === selectedDate) || days[0]

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/courts" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-600 font-bold text-white shadow-xs">
              CB
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-gray-900">
                CourtBook
              </p>
              <p className="text-xs text-gray-500">Court Details</p>
            </div>
          </Link>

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

      <main
        className={`mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 ${
          selectedSlot ? 'pb-28 lg:pb-8' : ''
        }`}
      >
        <div>
          <Link
            to="/courts"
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
            Back to all courts
          </Link>
        </div>

        {courtError ? (
          <div className="rounded-xl border border-red-200 bg-white p-8 text-center shadow-xs">
            <h1 className="text-base font-semibold text-gray-900">
              Could not load court details
            </h1>
            <p className="mt-1 text-sm text-gray-500">{courtError}</p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <Link
                to="/courts"
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Browse courts
              </Link>
              <button
                type="button"
                onClick={handleRetryCourt}
                className="rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700"
              >
                Try again
              </button>
            </div>
          </div>
        ) : (
          <>
            {courtLoading ? (
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs animate-pulse">
                <div className="h-56 w-full bg-gray-200 sm:h-64" />
                <div className="space-y-3 p-6">
                  <div className="h-7 w-1/3 rounded bg-gray-200" />
                  <div className="h-4 w-1/4 rounded bg-gray-100" />
                  <div className="h-4 w-2/3 rounded bg-gray-100" />
                </div>
              </div>
            ) : (
              court && (
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
                  <CourtBannerImage
                    imageUrl={court.imageUrl}
                    name={court.name}
                    sport={court.sport}
                  />
                  <div className="p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h1 className="text-2xl font-bold text-gray-900">
                          {court.name}
                        </h1>
                        <p className="mt-1 text-sm font-medium text-gray-600">
                          {court.city}
                          {court.address ? ` · ${court.address}` : ''}
                        </p>
                      </div>
                      <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        {court.sport}
                      </span>
                    </div>

                    {court.description && (
                      <p className="mt-4 text-sm leading-relaxed text-gray-600">
                        {court.description}
                      </p>
                    )}
                  </div>
                </section>
              )
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-5 lg:col-span-2">
                <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
                  <h2 className="text-base font-semibold text-gray-900">
                    Select a date
                  </h2>
                  <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {days.map((day) => {
                      const isSelected = day.iso === selectedDate
                      return (
                        <button
                          key={day.iso}
                          type="button"
                          onClick={() => handleSelectDate(day.iso)}
                          className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-colors ${
                            isSelected
                              ? 'border-green-600 bg-green-600 text-white shadow-xs'
                              : 'border-gray-200 bg-white text-gray-700 hover:border-green-500 hover:bg-green-50/40'
                          }`}
                        >
                          <span
                            className={`text-[11px] font-medium ${
                              isSelected ? 'text-green-100' : 'text-gray-500'
                            }`}
                          >
                            {day.weekday}
                          </span>
                          <span className="mt-0.5 text-base font-bold">
                            {day.dayNum}
                          </span>
                          <span
                            className={`text-[11px] ${
                              isSelected ? 'text-green-100' : 'text-gray-500'
                            }`}
                          >
                            {day.monthShort}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </section>

                <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-gray-900">
                      Available slots
                    </h2>
                    <span className="text-xs text-gray-500">
                      {selectedDayInfo.fullLabel}
                    </span>
                  </div>

                  {slotsError ? (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50/50 p-6 text-center">
                      <p className="text-sm font-medium text-red-700">
                        {slotsError}
                      </p>
                      <button
                        type="button"
                        onClick={handleRetrySlots}
                        className="mt-3 rounded-xl bg-green-600 px-4 py-2 text-xs font-semibold text-white hover:bg-green-700"
                      >
                        Try again
                      </button>
                    </div>
                  ) : slotsLoading ? (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <div
                          key={`slot-skeleton-${idx}`}
                          className="h-16 animate-pulse rounded-xl border border-gray-200 bg-gray-100"
                        />
                      ))}
                    </div>
                  ) : slots.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center">
                      <p className="text-sm font-semibold text-gray-800">
                        No slots for this day
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        Try choosing another day above to check timings.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                      {slots.map((slot) => {
                        const isAvailable = slot.status === 'AVAILABLE'
                        const isSelected =
                          isAvailable &&
                          selectedSlot?.startTime === slot.startTime

                        return (
                          <button
                            key={slot.startTime}
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => setSelectedSlot(slot)}
                            className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                              !isAvailable
                                ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400'
                                : isSelected
                                  ? 'border-green-600 bg-green-50 text-green-900 ring-2 ring-green-600/20'
                                  : 'border-gray-300 bg-white text-gray-800 hover:border-green-600 hover:bg-green-50/40'
                            }`}
                          >
                            <span className="text-sm font-semibold">
                              {formatSlotRange(slot.startTime, slot.endTime)}
                            </span>
                            <span
                              className={`mt-0.5 text-xs font-medium ${
                                !isAvailable
                                  ? 'text-gray-400'
                                  : isSelected
                                    ? 'text-green-700'
                                    : 'text-gray-500'
                              }`}
                            >
                              {formatPaiseAsRs(slot.pricePaise)}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </section>
              </div>

              <aside className="hidden lg:block lg:col-span-1">
                <div className="sticky top-24 rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
                  <h2 className="text-base font-semibold text-gray-900">
                    Booking Summary
                  </h2>

                  {selectedSlot ? (
                    <div className="mt-4 space-y-4">
                      <dl className="space-y-2.5 text-sm">
                        <div className="flex justify-between gap-3">
                          <dt className="text-gray-500">Court</dt>
                          <dd className="text-right font-medium text-gray-900">
                            {court?.name || '-'}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-gray-500">Date</dt>
                          <dd className="text-right font-medium text-gray-900">
                            {selectedDayInfo.fullLabel}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-gray-500">Time</dt>
                          <dd className="text-right font-medium text-gray-900">
                            {formatSlotRange(
                              selectedSlot.startTime,
                              selectedSlot.endTime
                            )}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3 border-t border-gray-200 pt-2.5">
                          <dt className="font-semibold text-gray-900">Price</dt>
                          <dd className="font-bold text-green-700">
                            {formatPaiseAsRs(selectedSlot.pricePaise)}
                          </dd>
                        </div>
                      </dl>

                      <div title="Booking coming soon">
                        <button
                          type="button"
                          disabled
                          title="Booking coming soon"
                          className="w-full cursor-not-allowed rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white opacity-50"
                        >
                          Continue to book
                        </button>
                      </div>
                      <p className="text-center text-xs text-gray-500">
                        Booking coming soon
                      </p>
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-gray-500">
                      Select an available time slot to see your booking summary.
                    </p>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}
      </main>

      {selectedSlot && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white px-4 py-3 shadow-lg lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-gray-900">
                {court?.name}
              </p>
              <p className="text-xs text-gray-500">
                {selectedDayInfo.weekday}, {selectedDayInfo.dayNum}{' '}
                {selectedDayInfo.monthShort} ·{' '}
                {formatSlotRange(selectedSlot.startTime, selectedSlot.endTime)}
              </p>
              <p className="text-sm font-bold text-green-700">
                {formatPaiseAsRs(selectedSlot.pricePaise)}
              </p>
            </div>

            <button
              type="button"
              disabled
              title="Booking coming soon"
              className="shrink-0 cursor-not-allowed rounded-xl bg-green-600 px-4 py-2.5 text-xs font-semibold text-white opacity-50"
            >
              Continue to book
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
