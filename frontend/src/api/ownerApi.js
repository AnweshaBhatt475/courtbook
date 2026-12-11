import apiClient from './client'

export async function getOwnerCourts({ page = 0, size = 10 } = {}) {
  const { data } = await apiClient.get('/owner/courts', {
    params: { page, size },
  })

  return {
    items: data.items || [],
    page: data.page ?? page,
    size: data.size ?? size,
    totalItems: data.totalItems ?? 0,
    totalPages: data.totalPages ?? 0,
  }
}

export async function getOwnerCourt(courtId) {
  const { data } = await apiClient.get(`/owner/courts/${courtId}`)
  return data
}

export async function createOwnerCourt(payload) {
  const { data } = await apiClient.post('/owner/courts', {
    name: payload.name.trim(),
    sport: payload.sport.trim(),
    city: payload.city.trim(),
    address: payload.address?.trim() || '',
    description: payload.description?.trim() || '',
    imageUrl: payload.imageUrl?.trim() || '',
  })
  return data
}

export async function updateOwnerCourt(courtId, payload) {
  const { data } = await apiClient.put(`/owner/courts/${courtId}`, {
    name: payload.name.trim(),
    sport: payload.sport.trim(),
    city: payload.city.trim(),
    address: payload.address?.trim() || '',
    description: payload.description?.trim() || '',
    imageUrl: payload.imageUrl?.trim() || '',
  })
  return data
}

export async function getCourtSlotTemplates(courtId) {
  const { data } = await apiClient.get(`/owner/courts/${courtId}/slot-templates`)
  return Array.isArray(data) ? data : []
}

export async function replaceCourtSlotTemplates(courtId, templates) {
  const { data } = await apiClient.put(
    `/owner/courts/${courtId}/slot-templates`,
    templates
  )
  return Array.isArray(data) ? data : []
}
