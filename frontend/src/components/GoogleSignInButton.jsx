import { useEffect, useRef } from 'react'

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client'
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || ''

let gsiLoadPromise = null

function loadGoogleScript() {
  if (window.google?.accounts?.id) {
    return Promise.resolve()
  }

  if (gsiLoadPromise) {
    return gsiLoadPromise
  }

  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GOOGLE_GSI_SRC}"]`)
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve()
        return
      }
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener(
        'error',
        () => {
          gsiLoadPromise = null
          reject(new Error('Failed to load Google Sign-In script.'))
        },
        { once: true }
      )
      return
    }

    const script = document.createElement('script')
    script.src = GOOGLE_GSI_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      gsiLoadPromise = null
      reject(new Error('Failed to load Google Sign-In script.'))
    }
    document.head.appendChild(script)
  })

  return gsiLoadPromise
}

export default function GoogleSignInButton({ onCredential, disabled = false }) {
  const containerRef = useRef(null)
  const callbackRef = useRef(onCredential)

  useEffect(() => {
    callbackRef.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return
    let cancelled = false

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) {
          return
        }

        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response?.credential) {
              callbackRef.current?.(response.credential)
            }
          },
        })

        const measuredWidth = containerRef.current.offsetWidth || 384
        const buttonWidth = Math.min(400, Math.max(240, measuredWidth))

        containerRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(containerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: buttonWidth,
        })
      })
      .catch(() => {
        // If Google script is blocked offline, keep email/password login usable.
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (!GOOGLE_CLIENT_ID) {
    return null
  }

  return (
    <div
      className={`w-full transition-opacity ${
        disabled ? 'pointer-events-none opacity-60' : ''
      }`}
    >
      <div ref={containerRef} className="flex w-full justify-center" />
    </div>
  )
}
