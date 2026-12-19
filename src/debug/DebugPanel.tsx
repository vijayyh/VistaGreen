import { useEffect } from 'react'
import { Leva, button, useControls } from 'leva'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'

const r = (n: number) => Math.round(n * 10) / 10

/** ?debug=true — camera authoring: free camera + copy pose JSON for src/data/waypoints.ts. */
export default function DebugPanel() {
  const [{ freeCamera }] = useControls('Camera', () => ({
    freeCamera: { value: false, label: 'Free camera' },
    'Copy camera pose JSON': button(() => {
      const cam = transient.camera
      const t = transient.target
      if (!cam || !t) return
      const pose = {
        position: [r(cam.position.x), r(cam.position.y), r(cam.position.z)],
        target: [r(t.x), r(t.y), r(t.z)],
        fov: r(cam.fov),
      }
      const json = JSON.stringify(pose)
      void navigator.clipboard?.writeText(json)
      console.info('[debug] camera pose copied:', json)
    }),
  }))

  useEffect(() => {
    useStore.getState().setDebugFreeCamera(freeCamera)
  }, [freeCamera])

  useEffect(() => {
    const unsub = useStore.subscribe((s) => {
      // Mirror mode in the title for quick FSM checks.
      document.title = `VistaGreen · ${s.mode}${s.activeId ? ` · ${s.activeId}` : ''}`
    })
    return unsub
  }, [])

  return (
    <div className="fixed top-24 right-4 z-[70] w-72">
      <Leva fill collapsed={false} titleBar={{ title: 'VistaGreen debug' }} />
    </div>
  )
}
