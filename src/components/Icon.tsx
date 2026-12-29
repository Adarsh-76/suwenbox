import type { ReactNode } from 'react'

export type IconName =
  | 'arrow'
  | 'check'
  | 'chevron'
  | 'clipboard'
  | 'download'
  | 'external'
  | 'fingerprint'
  | 'globe'
  | 'lock'
  | 'menu'
  | 'moon'
  | 'moon-star'
  | 'scan'
  | 'shield'
  | 'sun'
  | 'x'

interface IconProps {
  name: IconName
  size?: number
  className?: string
}

const paths: Record<IconName, ReactNode> = {
  arrow: <path d="M5 12h14m-7-7 7 7-7 7" />,
  check: <path d="m5 12 4 4L19 6" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  clipboard: <><rect x="8" y="4" width="12" height="16" rx="2" /><path d="M16 4V3H6a2 2 0 0 0-2 2v12h2" /></>,
  download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 20h14" /></>,
  external: <><path d="M14 4h6v6m-11 3L20 4" /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" /></>,
  fingerprint: <><path d="M12 11a2 2 0 0 0-2 2c0 3-.5 5.5-1.5 7" /><path d="M14 13c0 3.2-.3 5.5-1.1 7" /><path d="M8 13a4 4 0 0 1 8 0c0 4-.3 6.7-1 9" /><path d="M6 13a6 6 0 0 1 12 0c0 1.7 0 3.3-.2 4.8" /><path d="M4 13a8 8 0 0 1 16 0c0 1 0 2-.1 3" /><path d="M12 7a6 6 0 0 0-6 6" /><path d="M12 3a10 10 0 0 0-10 10" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  moon: <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z" />,
  'moon-star': <><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z" /><path d="m18 3 .6 1.4L20 5l-1.4.6L18 7l-.6-1.4L16 5l1.4-.6L18 3Z" /></>,
  scan: <><path d="M4 8V5a1 1 0 0 1 1-1h3m8 0h3a1 1 0 0 1 1 1v3m0 8v3a1 1 0 0 1-1 1h-3m-8 0H5a1 1 0 0 1-1-1v-3" /><path d="M4 12h16" /></>,
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  x: <path d="m18 6-12 12M6 6l12 12" />,
}

export default function Icon({ name, size = 20, className }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}

