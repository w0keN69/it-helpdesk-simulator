import { useSyncExternalStore } from 'react'

// Hash routes work on any static host without server rules.
const read = (): string => { const h = typeof location === 'undefined' ? '' : location.hash.replace(/^#/, ''); return h.startsWith('/') ? h : '/' }
const sub = (l: () => void) => { window.addEventListener('hashchange', l); return () => window.removeEventListener('hashchange', l) }
export const useRoute = (): string[] => useSyncExternalStore(sub, read, () => '/').split('?')[0].split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x) } catch { return x } })
export const go = (path: string): void => { location.hash = path }
