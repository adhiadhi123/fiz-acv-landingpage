import { LOGO_PATH, LOGO_VIEWBOX } from '../../data/logo'

interface WordmarkProps {
  className?: string
  title?: string
  tm?: boolean
}

/** The original FIZ wordmark (vectorised from the packaging) with optional ™. */
export function Wordmark({ className, title = 'FIZ', tm = true }: WordmarkProps) {
  const w = LOGO_VIEWBOX.width + (tm ? 260 : 0)
  return (
    <svg
      className={className}
      viewBox={`0 0 ${w} ${LOGO_VIEWBOX.height}`}
      role="img"
      aria-label={tm ? `${title}™` : title}
      fill="currentColor"
    >
      <path d={LOGO_PATH} />
      {tm && (
        <text x={LOGO_VIEWBOX.width + 30} y={170} fontSize={190} fontWeight={700} fontFamily="Inter Variable, Arial, sans-serif">
          ™
        </text>
      )}
    </svg>
  )
}
