import { lazy, Suspense, useEffect } from 'react'
import { initScroll, setScrollLocked, ScrollTrigger } from '@/lib/scroll'
import { MOBILE_QUERY, isDebug } from '@/lib/device'
import { useStore } from '@/state/useStore'
import { transient } from '@/state/transient'
import { initRouter } from '@/state/router'
import Navbar from '@/ui/Navbar'
import IntroTypography from '@/ui/IntroTypography'
import FeaturedStrip from '@/ui/FeaturedStrip'
import About from '@/ui/About'
import Services from '@/ui/Services'
import HomesSection from '@/ui/HomesSection'
import Testimonials from '@/ui/Testimonials'
import ClosingCta from '@/ui/ClosingCta'
import QuickContact from '@/ui/QuickContact'
import ProjectsGrid from '@/ui/ProjectsGrid'
import Partners from '@/ui/Partners'
import Contact from '@/ui/Contact'
import InfoPanel from '@/ui/InfoPanel'
import ExploreHud from '@/ui/ExploreHud'
import HoverLabel from '@/ui/HoverLabel'
import LevelPanel from '@/ui/LevelPanel'
import HomePanel from '@/ui/HomePanel'
import Loader from '@/ui/Loader'

const Stage = lazy(() => import('./Stage'))
const DebugPanel = lazy(() => import('@/debug/DebugPanel'))

export default function App() {
  // Smooth scroll + scroll lock follows the FSM.
  useEffect(() => {
    const dispose = initScroll()
    // Keep scroll triggers in step with layout (fonts, reveals, filters change the page height).
    let t = 0
    let lastH = document.body.scrollHeight
    const ro = new ResizeObserver(() => {
      const h = document.body.scrollHeight
      if (Math.abs(h - lastH) < 2) return
      lastH = h
      window.clearTimeout(t)
      t = window.setTimeout(() => ScrollTrigger.refresh(), 200)
    })
    ro.observe(document.body)
    const unsub = useStore.subscribe((s, prev) => {
      if (s.mode !== prev.mode) setScrollLocked(s.mode !== 'SCROLL_INTRO')
    })
    return () => {
      ro.disconnect()
      window.clearTimeout(t)
      unsub()
      dispose()
    }
  }, [])

  // Addresses for projects, floors and rooms.
  useEffect(() => initRouter(), [])

  // The page wears the same time of day as the 3D scene.
  const time = useStore((s) => s.time)
  useEffect(() => {
    document.documentElement.dataset.theme = time
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', time === 'night' ? '#10171a' : '#f6f2ea')
  }, [time])

  // Viewport class (mobile ↔ desktop) and pointer tracking.
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY)
    const onChange = () => {
      useStore.getState().setViewport(mq.matches)
      if (mq.matches) useStore.getState().exitExplore()
      ScrollTrigger.refresh()
    }
    const onPointer = (e: PointerEvent) => {
      transient.pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      transient.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1)
      transient.pointerPx.x = e.clientX
      transient.pointerPx.y = e.clientY
    }
    mq.addEventListener('change', onChange)
    window.addEventListener('pointermove', onPointer, { passive: true })
    return () => {
      mq.removeEventListener('change', onChange)
      window.removeEventListener('pointermove', onPointer)
    }
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        <Stage />
      </Suspense>
      <Navbar />
      <main>
        <IntroTypography />
        <FeaturedStrip />
        <About />
        <Services />
        <HomesSection />
        <ProjectsGrid />
        <Partners />
        <Testimonials />
        <ClosingCta />
        <Contact />
      </main>
      <ExploreHud />
      <InfoPanel />
      <HoverLabel />
      <LevelPanel />
      <HomePanel />
      <QuickContact />
      <Loader />
      {isDebug() && (
        <Suspense fallback={null}>
          <DebugPanel />
        </Suspense>
      )}
    </>
  )
}
