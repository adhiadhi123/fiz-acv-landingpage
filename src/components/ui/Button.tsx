import type { ReactNode, MouseEvent } from 'react'
import { ArrowRight, ArrowDown } from 'lucide-react'

interface ButtonProps {
  children: ReactNode
  onClick?: (e: MouseEvent<HTMLButtonElement | HTMLAnchorElement>) => void
  href?: string
  variant?: 'primary' | 'ghost'
  icon?: 'right' | 'down' | 'none'
  className?: string
  ariaLabel?: string
}

/**
 * The site's one button component. `primary` is THE call to action of a section (lime, from the
 * --cta-* tokens in styles/buttons.css); `ghost` is a secondary action beside it (monochrome).
 * Keyboard-first; the arrow slides in its own direction on hover / focus.
 */
export function Button({ children, onClick, href, variant = 'primary', icon = 'right', className = '', ariaLabel }: ButtonProps) {
  const Icon = icon === 'down' ? ArrowDown : ArrowRight
  const content = (
    <>
      <span className="btn__label">{children}</span>
      {icon !== 'none' && (
        <span className="btn__icon" aria-hidden="true" data-dir={icon === 'down' ? 'down' : 'right'}>
          <Icon size={18} strokeWidth={2.2} />
        </span>
      )}
    </>
  )
  const cls = `btn btn--${variant}${icon === 'none' ? ' btn--noicon' : ''} ${className}`
  if (href)
    return (
      <a className={cls} href={href} onClick={onClick} aria-label={ariaLabel} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
        {content}
      </a>
    )
  return (
    <button type="button" className={cls} onClick={onClick} aria-label={ariaLabel}>
      {content}
    </button>
  )
}
