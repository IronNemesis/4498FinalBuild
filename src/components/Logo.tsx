import { useTheme } from '../theme'

const SRC = {
  mark: { light: './brand/mark.webp', dark: './brand/mark-dark.webp' },
  full: { light: './brand/logo.webp', dark: './brand/logo-dark.webp' },
}

/**
 * The Central Coast Surf School logo.
 * `variant="mark"` is the CC-and-wave symbol; `"full"` adds the wordmark.
 * `on` says what it sits on: `"dark"` for always-dark surfaces (sidebar, sign-in hero),
 * `"theme"` to follow light/dark mode.
 */
export default function Logo({
  variant = 'mark',
  on = 'theme',
  className = '',
}: {
  variant?: 'mark' | 'full'
  on?: 'dark' | 'theme'
  className?: string
}) {
  const { theme } = useTheme()
  const tone = on === 'dark' || theme === 'dark' ? 'dark' : 'light'
  return (
    <img
      className={`logo-img ${variant} ${className}`}
      src={SRC[variant][tone]}
      alt={variant === 'full' ? 'Central Coast Surf School' : ''}
      aria-hidden={variant === 'mark' ? true : undefined}
      draggable={false}
    />
  )
}
