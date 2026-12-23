import { nav } from '@/data/copy'
import { useStore } from '@/state/useStore'

/** Golden hour ↔ night, for the 3D scene and the page together. */
export default function TimeToggle({ className = '' }: { className?: string }) {
  const night = useStore((s) => s.time === 'night')
  return (
    <button
      type="button"
      role="switch"
      aria-checked={night}
      aria-label={nav.nightMode}
      title={night ? nav.toDay : nav.toNight}
      onClick={() => useStore.getState().toggleTime()}
      className={`relative flex h-10 w-[4.5rem] shrink-0 items-center border border-ink/25 bg-paper transition-colors duration-500 hover:border-ink ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-[3px] bottom-[3px] w-[2.0625rem] bg-ink transition-[left] duration-500 ease-(--ease-arch) ${night ? 'left-[calc(100%-2.0625rem-3px)]' : 'left-[3px]'}`}
      />
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" className={`relative mx-auto h-[1.0625rem] w-[1.0625rem] transition-colors duration-500 ${night ? 'text-ink' : 'text-paper'}`}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" />
      </svg>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" className={`relative mx-auto h-[1.0625rem] w-[1.0625rem] transition-colors duration-500 ${night ? 'text-paper' : 'text-ink'}`}>
        <path d="M20 14.5A8.2 8.2 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  )
}
