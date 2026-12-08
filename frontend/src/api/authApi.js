import apiClient, {
  clearStoredAuth,
  getStoredAuth,
  saveStoredAuth,
} from './client'

export { clearStoredAuth, getStoredAuth, saveStoredAuth }

export const isGoogleSignInEnabled = Boolean(
  import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()
)

export function getHomePathForRole(role) {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard'
    case 'OWNER':
      return '/owner/courts'
    case 'CUSTOMER':
      return '/courts'
    default:
      return '/login'
  }
}

export async function loginUser({ email, password }) {
  const { data } = await apiClient.post('/auth/login', {
    email: email.trim(),
    password,
  })

  const auth = {
    user: data.user,
    token: data.accessToken,
  }
  saveStoredAuth(auth)
  return auth
}

export async function registerUser({ name, email, phone, password, role }) {
  const { data } = await apiClient.post('/auth/register', {
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    password,
    role,
  })

  const auth = {
    user: data.user,
    token: data.accessToken,
  }
  saveStoredAuth(auth)
  return auth
}

export async function googleLogin({ idToken, role = null }) {
  const payload = role ? { idToken, role } : { idToken }
  const { data } = await apiClient.post('/auth/google', payload)

  const auth = {
    user: data.user,
    token: data.accessToken,
  }
  saveStoredAuth(auth)
  return auth
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/auth/me')
  const { token } = getStoredAuth()
  if (token && data) {
    saveStoredAuth({ user: data, token })
  }
  return data
}
