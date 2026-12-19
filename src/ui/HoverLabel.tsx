import { useEffect, useRef } from 'react'
import { getHotspot } from '@/data/hotspots'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'

/** 2D label that follows the pointer while a 3D marker is hovered. */
export default function HoverLabel() {
  const hoveredId = useStore((s) => s.hoveredId)
  const ref = useRef<HTMLDivElement>(null)
  const hotspot = getHotspot(hoveredId)

  useEffect(() => {
    if (!hotspot) return
    let raf = 0
    const tick = () => {
      const el = ref.current
      if (el) el.style.transform = `translate3d(${transient.pointerPx.x + 18}px, ${transient.pointerPx.y + 14}px, 0)`
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [hotspot])

  if (!hotspot) return null
  return (
    <div ref={ref} className="pointer-events-none fixed top-0 left-0 z-50 border hairline bg-paper px-3 py-2" role="status">
      <span className="eyebrow text-ink">{hotspot.label}</span>
    </div>
  )
}
