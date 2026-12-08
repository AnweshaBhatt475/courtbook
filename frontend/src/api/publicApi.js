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
