import apiClient, {
  clearStoredAuth,
  getStoredAuth,
  saveStoredAuth,
} from './client'

export { clearStoredAuth, getStoredAuth, saveStoredAuth }

function mapCourt(court) {
  return {
    id: court.id,
    name: court.name,
    ownerName: court.ownerName,
    city: court.city,
    sport: court.sport,
    active: Boolean(court.active),
    status: court.active ? 'ACTIVE' : 'TAKEN_DOWN',
  }
}

export async function loginAdmin({ email, password }) {
  const { data } = await apiClient.post('/auth/login', {
    email: email.trim(),
    password,
  })

  if (data?.user?.role !== 'ADMIN') {
    throw new Error('Access denied. Only ADMIN accounts can sign in here.')
  }

  const auth = {
    user: data.user,
    token: data.accessToken,
  }
  saveStoredAuth(auth)
  return auth
}

export async function getDashboardStats() {
  const { data } = await apiClient.get('/admin/stats')
  return {
    totalOwners: data.totalOwners ?? 0,
    activeOwners: data.activeOwners ?? 0,
    pendingOwners: data.pendingOwners ?? 0,
    totalCourts: data.totalCourts ?? 0,
    activeCourts: data.activeCourts ?? 0,
    takenDownCourts: data.takenDownCourts ?? 0,
    totalBookings: data.totalBookings ?? 0,
    totalRevenue: data.totalRevenue ?? 0,
  }
}

export async function getOwners({
  status = 'PENDING',
  search = '',
  page = 0,
  size = 10,
} = {}) {
  const { data } = await apiClient.get('/admin/owners', {
    params: {
      status: status || '',
      search: search.trim(),
      page,
      size,
    },
  })

  return {
    items: data.items || [],
    page: data.page ?? page,
    size: data.size ?? size,
    totalItems: data.totalItems ?? 0,
    totalPages: data.totalPages ?? 0,
  }
}

export async function getOwnerTabCounts() {
  const [pendingRes, activeRes, blockedRes] = await Promise.all([
    apiClient.get('/admin/owners', {
      params: { status: 'PENDING', search: '', page: 0, size: 1 },
    }),
    apiClient.get('/admin/owners', {
      params: { status: 'ACTIVE', search: '', page: 0, size: 1 },
    }),
    apiClient.get('/admin/owners', {
      params: { status: 'BLOCKED', search: '', page: 0, size: 1 },
    }),
  ])

  return {
    PENDING: pendingRes.data?.totalItems ?? 0,
    ACTIVE: activeRes.data?.totalItems ?? 0,
    BLOCKED: blockedRes.data?.totalItems ?? 0,
  }
}

export async function updateOwnerStatus(ownerId, { status, reason = '' }) {
  const { data } = await apiClient.patch(`/admin/owners/${ownerId}/status`, {
    status,
    reason,
  })
  return data
}

export async function approveOwner(ownerId, reason = '') {
  return updateOwnerStatus(ownerId, { status: 'ACTIVE', reason })
}

export async function rejectOwner(ownerId, reason = '') {
  return updateOwnerStatus(ownerId, { status: 'REJECTED', reason })
}

export async function blockOwner(ownerId, reason = '') {
  return updateOwnerStatus(ownerId, { status: 'BLOCKED', reason })
}

export async function unblockOwner(ownerId, reason = '') {
  return updateOwnerStatus(ownerId, { status: 'ACTIVE', reason })
}

export async function getCourts({ page = 0, size = 10 } = {}) {
  const { data } = await apiClient.get('/admin/courts', {
    params: { page, size },
  })

  return {
    items: (data.items || []).map(mapCourt),
    page: data.page ?? page,
    size: data.size ?? size,
    totalItems: data.totalItems ?? 0,
    totalPages: data.totalPages ?? 0,
  }
}

export async function toggleCourtStatus(courtId, active) {
  const { data } = await apiClient.patch(`/admin/courts/${courtId}/active`, {
    active,
  })
  return mapCourt(data)
}
