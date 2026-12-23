import { useEffect, useState } from 'react'
import { brand, loader } from '@/data/copy'
import { useStore } from '@/state/useStore'

/** Always light (`on-scene`), day or night: the logo only goes on light backgrounds. Covers the page until the first WebGL frame has drawn. */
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
      className={`on-scene fixed inset-0 z-[60] flex items-end bg-paper px-5 pb-10 transition-opacity duration-700 md:px-10 ${ready ? 'opacity-0' : 'opacity-100'}`}
      role="progressbar"
      aria-label={loader.label}
      aria-busy={!ready}
    >
      <div className="mx-auto w-full max-w-[1440px]">
        <img src={brand.logo} alt={brand.name} width={1475} height={1259} className="h-36 w-auto md:h-48" />
        <div className="mt-6 h-px w-full overflow-hidden bg-ink/10">
          <div className={`h-full origin-left bg-ink transition-transform duration-[1200ms] ${ready ? 'scale-x-100' : 'scale-x-[0.6]'}`} />
        </div>
      </div>
    </div>
  )
}
