import { useEffect, useRef } from 'react'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'

/**
 * Debug-only free camera. When enabled, CameraRig yields and OrbitControls
 * owns the camera, starting from the rig's current look target.
 */
export default function DebugOrbit() {
  const enabled = useStore((s) => s.debugFreeCamera)
  const ref = useRef<OrbitControlsImpl>(null)

  useEffect(() => {
    const c = ref.current
    if (enabled && c && transient.target) {
      c.target.copy(transient.target)
      c.update()
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enableDamping
      onChange={() => {
        if (ref.current && transient.target) transient.target.copy(ref.current.target)
      }}
    />
  )
}
