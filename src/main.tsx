import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import '@fontsource-variable/cascadia-code/wght.css'
import './ui/styles.css'
import { adopt, flush, init, refresh } from './state/store'
import { App } from './ui/App'

init()
window.addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else refresh() })
window.addEventListener('hashchange', refresh)
setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 60_000)
// Another tab saved newer progress: take it over instead of overwriting it later.
window.addEventListener('storage', (e) => adopt(e.key))

createRoot(document.getElementById('root') as HTMLElement).render(<StrictMode><App /></StrictMode>)
