import { useSyncExternalStore } from 'react'

const subscribe = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

/** Is er internet? Volgt de online/offline-events van de browser. */
export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
