import {
  initialCourts,
  initialOwners,
  mockBookingMetrics,
} from '../mock/adminMock'

const AUTH_USER_KEY = 'courtbook_user'
const AUTH_TOKEN_KEY = 'courtbook_token'
const SIMULATED_DELAY_MS = 320

// In-memory mock stores so mutations persist across navigation during a session.
let ownersStore = initialOwners.map((owner) => ({ ...owner }))
let courtsStore = initialCourts.map((court) => ({ ...court }))

const delay = (ms = SIMULATED_DELAY_MS) =>
  new Promise((resolve) => setTimeout(resolve, ms))

export function getStoredAuth() {
  try {
    const rawUser = localStorage.getItem(AUTH_USER_KEY)
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    if (!rawUser || !token) {
      return { user: null, token: null }
    }
    const user = JSON.parse(rawUser)
    return { user, token }
  } catch {
    return { user: null, token: null }
  }
}

export function saveStoredAuth({ user, token }) {
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
  localStorage.setItem(AUTH_TOKEN_KEY, token)
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_USER_KEY)
  localStorage.removeItem(AUTH_TOKEN_KEY)
}

/**
 * Authenticate a Super Admin user.
 * Replace with: const { data } = await axios.post('/api/auth/login', { email, password })
 */
export async function loginAdmin({ email, password }) {
  await delay()

  const normalizedEmail = email.trim().toLowerCase()
  if (normalizedEmail !== 'admin@courtbook.com' || !password.trim()) {
    throw new Error('Invalid email or password. Please check your credentials.')
  }

  const user = {
    id: 'adm_001',
    name: 'Aarav Kapoor',
    email: 'admin@courtbook.com',
    role: 'ADMIN',
  }
  const token = 'mock-jwt-token-courtbook-admin'

  saveStoredAuth({ user, token })
  return { user, token }
}

/**
 * Fetch high-level metrics for the Super Admin dashboard.
 * Replace with: const { data } = await axios.get('/api/admin/dashboard')
 */
export async function getDashboardStats() {
  await delay()

  const nonRejectedOwners = ownersStore.filter((o) => o.status !== 'REJECTED')
  const pendingOwners = nonRejectedOwners.filter(
    (o) => o.status === 'PENDING'
  ).length
  const activeOwners = nonRejectedOwners.filter(
    (o) => o.status === 'ACTIVE'
  ).length
  const blockedOwners = nonRejectedOwners.filter(
    (o) => o.status === 'BLOCKED'
  ).length

  const activeCourts = courtsStore.filter((c) => c.status === 'ACTIVE').length
  const takenDownCourts = courtsStore.filter(
    (c) => c.status === 'TAKEN_DOWN'
  ).length

  return {
    totalOwners: nonRejectedOwners.length,
    totalCourts: courtsStore.length,
    totalBookings: mockBookingMetrics.totalBookings,
    totalRevenue: mockBookingMetrics.totalRevenue,
    pendingOwners,
    activeOwners,
    blockedOwners,
    activeCourts,
    takenDownCourts,
  }
}

/**
 * Fetch owners filtered by status and search term, along with tab counts.
 * Replace with: const { data } = await axios.get('/api/admin/owners', { params: { status, search } })
 */
export async function getOwners({ status = 'PENDING', search = '' } = {}) {
  await delay()

  const activeRecords = ownersStore.filter((o) => o.status !== 'REJECTED')
  const counts = {
    PENDING: activeRecords.filter((o) => o.status === 'PENDING').length,
    ACTIVE: activeRecords.filter((o) => o.status === 'ACTIVE').length,
    BLOCKED: activeRecords.filter((o) => o.status === 'BLOCKED').length,
  }

  const query = search.trim().toLowerCase()
  const items = activeRecords.filter((owner) => {
    const matchesStatus = !status || owner.status === status
    const matchesSearch =
      !query ||
      owner.name.toLowerCase().includes(query) ||
      owner.email.toLowerCase().includes(query)
    return matchesStatus && matchesSearch
  })

  return { items, counts }
}

function updateOwnerStatus(ownerId, nextStatus) {
  const index = ownersStore.findIndex((o) => o.id === ownerId)
  if (index === -1) {
    throw new Error('Owner not found.')
  }
  const updated = { ...ownersStore[index], status: nextStatus }
  ownersStore = [
    ...ownersStore.slice(0, index),
    updated,
    ...ownersStore.slice(index + 1),
  ]
  return updated
}

/**
 * Approve a pending owner.
 * Replace with: const { data } = await axios.patch(`/api/admin/owners/${ownerId}/approve`)
 */
export async function approveOwner(ownerId) {
  await delay(250)
  return updateOwnerStatus(ownerId, 'ACTIVE')
}

/**
 * Reject a pending owner.
 * Replace with: const { data } = await axios.patch(`/api/admin/owners/${ownerId}/reject`)
 */
export async function rejectOwner(ownerId) {
  await delay(250)
  return updateOwnerStatus(ownerId, 'REJECTED')
}

/**
 * Block an active owner.
 * Replace with: const { data } = await axios.patch(`/api/admin/owners/${ownerId}/block`)
 */
export async function blockOwner(ownerId) {
  await delay(250)
  return updateOwnerStatus(ownerId, 'BLOCKED')
}

/**
 * Unblock a blocked owner.
 * Replace with: const { data } = await axios.patch(`/api/admin/owners/${ownerId}/unblock`)
 */
export async function unblockOwner(ownerId) {
  await delay(250)
  return updateOwnerStatus(ownerId, 'ACTIVE')
}

/**
 * Fetch all courts.
 * Replace with: const { data } = await axios.get('/api/admin/courts', { params: { search } })
 */
export async function getCourts({ search = '' } = {}) {
  await delay()

  const query = search.trim().toLowerCase()
  if (!query) {
    return courtsStore.map((court) => ({ ...court }))
  }

  return courtsStore
    .filter(
      (court) =>
        court.name.toLowerCase().includes(query) ||
        court.ownerName.toLowerCase().includes(query) ||
        court.city.toLowerCase().includes(query) ||
        court.sport.toLowerCase().includes(query)
    )
    .map((court) => ({ ...court }))
}

/**
 * Toggle a court between ACTIVE and TAKEN_DOWN.
 * Replace with: const { data } = await axios.patch(`/api/admin/courts/${courtId}/toggle-status`)
 */
export async function toggleCourtStatus(courtId) {
  await delay(250)
  const index = courtsStore.findIndex((c) => c.id === courtId)
  if (index === -1) {
    throw new Error('Court not found.')
  }
  const current = courtsStore[index]
  const nextStatus = current.status === 'ACTIVE' ? 'TAKEN_DOWN' : 'ACTIVE'
  const updated = { ...current, status: nextStatus }
  courtsStore = [
    ...courtsStore.slice(0, index),
    updated,
    ...courtsStore.slice(index + 1),
  ]
  return updated
}
