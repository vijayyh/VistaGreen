import { useEffect, useState } from 'react'
import { share } from '@/data/copy'
import { shareUrl } from '@/state/router'

/** Copies the address of the current 3D view, so it can be sent to someone. */
export default function CopyLink({ className = '' }: { className?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  useEffect(() => {
    if (state === 'idle') return
    const id = window.setTimeout(() => setState('idle'), 2400)
    return () => window.clearTimeout(id)
  }, [state])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl())
      setState('done')
    } catch {
      setState('failed')
    }
  }
  return (
    <button type="button" onClick={() => void copy()} className={`btn ${className}`}>
      <span aria-live="polite">{state === 'done' ? share.done : state === 'failed' ? share.failed : share.copy}</span>
    </button>
  )
}
