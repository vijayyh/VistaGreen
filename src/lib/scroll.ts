import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

/** Lenis drives smooth scroll; ScrollTrigger listens to it; both tick on GSAP's ticker. */
export function initScroll(): () => void {
  if (lenis) return () => {}
  const instance = new Lenis({ duration: 1.15, smoothWheel: true })
  lenis = instance
  instance.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => instance.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(tick)
    instance.destroy()
    lenis = null
  }
}

export function setScrollLocked(locked: boolean) {
  if (!lenis) return
  if (locked) lenis.stop()
  else lenis.start()
}

export function scrollToId(id: string, immediate = false) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { immediate, duration: 1.4 })
  else el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' })
}

export { gsap, ScrollTrigger }
