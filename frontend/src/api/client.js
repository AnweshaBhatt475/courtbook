import axios from 'axios'

export const AUTH_USER_KEY = 'courtbook_user'
export const AUTH_TOKEN_KEY = 'courtbook_token'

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

function extractErrorMessage(error) {
  const data = error.response?.data
  if (data) {
    if (data.fieldErrors && typeof data.fieldErrors === 'object') {
      const firstFieldMessage = Object.values(data.fieldErrors)[0]
      if (firstFieldMessage) return firstFieldMessage
    }
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message
    }
    if (typeof data.error === 'string' && data.error.trim()) {
      return data.error
    }
  }
  return error.message || 'Something went wrong. Please try again.'
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''
    const isAuthSubmit =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/google')

    if (status === 401 && !isAuthSubmit) {
      clearStoredAuth()
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }

    const normalizedError = new Error(extractErrorMessage(error))
    normalizedError.status = status
    normalizedError.code = error.response?.data?.code || null
    normalizedError.fieldErrors = error.response?.data?.fieldErrors || null
    return Promise.reject(normalizedError)
  }
)

export default apiClient
