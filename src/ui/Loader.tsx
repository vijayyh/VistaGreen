import { useEffect, useState } from 'react'
import { brand, loader } from '@/data/copy'
import { useStore } from '@/state/useStore'

/** Full-screen paper cover until the first WebGL frame has drawn. */
export default function Loader() {
  const ready = useStore((s) => s.sceneReady)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 900)
    return () => clearTimeout(t)
  }, [ready])

  if (gone) return null
  return (
    <div
      className={`fixed inset-0 z-[60] flex items-end bg-paper px-5 pb-10 transition-opacity duration-700 md:px-10 ${ready ? 'opacity-0' : 'opacity-100'}`}
      role="progressbar"
      aria-label={loader.label}
      aria-busy={!ready}
    >
      <div className="mx-auto w-full max-w-[1440px]">
        <p className="display text-5xl md:text-7xl">{brand.name}</p>
        <div className="mt-6 h-px w-full overflow-hidden bg-ink/10">
          <div className={`h-full origin-left bg-ink transition-transform duration-[1200ms] ${ready ? 'scale-x-100' : 'scale-x-[0.6]'}`} />
        </div>
      </div>
    </div>
  )
}
