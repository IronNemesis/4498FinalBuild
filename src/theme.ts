import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
const KEY = 'ccss-theme'

function current(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

const listeners = new Set<() => void>()
function apply(t: Theme) {
  // Switch instantly: without this, every element's colour transition would animate at once.
  const root = document.documentElement
  root.classList.add('theme-switching')
  root.dataset.theme = t
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')))
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', t === 'dark' ? '#0a101c' : '#f3f6fa')
  listeners.forEach((l) => l())
}

// Follow the OS setting until the user picks a theme themselves.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!localStorage.getItem(KEY)) apply(e.matches ? 'dark' : 'light')
})
// Keep other tabs in step.
window.addEventListener('storage', (e) => {
  if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark')) apply(e.newValue)
})

export function useTheme() {
  const theme = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    current,
  )
  const toggle = () => {
    const next: Theme = current() === 'dark' ? 'light' : 'dark'
    localStorage.setItem(KEY, next)
    apply(next)
  }
  return { theme, toggle }
}
