import apiClient from './client'

export async function getPublicCourts({
  city = '',
  sport = '',
  page = 0,
  size = 12,
} = {}) {
  const { data } = await apiClient.get('/courts', {
    params: {
      city: city.trim(),
      sport: sport.trim(),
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

export async function getPublicCourt(courtId) {
  const { data } = await apiClient.get(`/courts/${courtId}`)
  return data
}

export async function getCourtAvailability(courtId, date) {
  const { data } = await apiClient.get(`/courts/${courtId}/availability`, {
    params: { date },
  })
  return {
    courtId: data.courtId ?? courtId,
    date: data.date ?? date,
    slots: Array.isArray(data.slots) ? data.slots : [],
  }
}
