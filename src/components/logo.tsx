export function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 13.5 5.5 6h13L21 13.5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M3 13.5h5l1.5 2.5h5L16 13.5h5V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 9.5h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
