import { Component, Suspense, useMemo, type ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import { Mesh } from 'three'
import { dracoPath } from '@/data/models'

function Gltf({ url, shadows }: { url: string; shadows: boolean }) {
  const { scene } = useGLTF(url, dracoPath)
  const object = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((o) => {
      if (o instanceof Mesh) {
        o.castShadow = shadows
        o.receiveShadow = shadows
      }
    })
    return clone
  }, [scene, shadows])
  return <primitive object={object} />
}

/** If a model fails to load, keep the placeholder instead of taking down the canvas. */
class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[model] load failed, using placeholder:', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

/** A Blender .glb with the procedural placeholder shown until (or instead of) it loads. */
export default function Model({ url, shadows, fallback }: { url: string | null; shadows: boolean; fallback: ReactNode }) {
  if (!url) return <>{fallback}</>
  return (
    <Fallback fallback={fallback}>
      <Suspense fallback={fallback}>
        <Gltf url={url} shadows={shadows} />
      </Suspense>
    </Fallback>
  )
}
