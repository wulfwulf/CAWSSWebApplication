export function Logo({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M26 10 14 27h8l-2 11 14-19h-9l1-9z" fill="currentColor" />
    </svg>
  )
}
