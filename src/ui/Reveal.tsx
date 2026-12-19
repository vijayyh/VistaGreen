import { createElement, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

/** One shared observer: elements fade and rise in once as they enter the viewport. */
let observer: IntersectionObserver | null = null
function getObserver() {
  if (observer) return observer
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('is-in')
        observer?.unobserve(e.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  )
  return observer
}

interface Props {
  children: ReactNode
  as?: 'div' | 'li' | 'section' | 'p' | 'h2'
  delay?: number
  className?: string
}

export default function Reveal({ children, as = 'div', delay = 0, className = '' }: Props) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const o = getObserver()
    o.observe(el)
    return () => o.unobserve(el)
  }, [])
  return createElement(
    as,
    { ref, className: `reveal ${className}`, style: { '--reveal-delay': `${delay}ms` } as CSSProperties },
    children,
  )
}
