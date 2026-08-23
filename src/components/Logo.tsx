interface LogoProps {
  size?: number
}

/** The SuwenBox mark: a box with a light inside. */
export default function Logo({ size = 26 }: LogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeOpacity="0.85"
      />
      <rect x="19" y="19" width="18" height="18" rx="5" fill="var(--accent)" />
      <rect
        x="31"
        y="31"
        width="13"
        height="13"
        rx="4"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeOpacity="0.5"
      />
    </svg>
  )
}
