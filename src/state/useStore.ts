import { create } from 'zustand'
import { explorePose, inspectPoses } from '@/data/waypoints'
import type { Pose } from '@/data/types'
import { detectGpuTier, isMobileViewport, type GpuTier } from '@/lib/device'

export type Mode = 'SCROLL_INTRO' | 'TRANSITIONING' | 'EXPLORE' | 'INSPECT'
type RestMode = Exclude<Mode, 'TRANSITIONING'>

/** A camera flight request. 'intro' = wherever the scroll intro currently frames. */
export interface Flight {
  id: number
  to: Pose | 'intro'
  next: RestMode
}

interface State {
  mode: Mode
  flight: Flight | null
  /** Hotspot being inspected (or flown to). */
  activeId: string | null
  hoveredId: string | null
  /** Mobile/HTML bottom sheet: hotspot id shown without camera flight. */
  sheetId: string | null
  /** Pre-selected interest for the contact form. */
  enquiryInterest: string | null
  isMobile: boolean
  gpuTier: GpuTier
  /** Canvas is on screen (intro section visible or exploring). */
  stageVisible: boolean
  sceneReady: boolean
  debugFreeCamera: boolean

  enterExplore: () => void
  inspect: (hotspotId: string) => void
  overview: () => void
  /** Free navigation: fly to any pose. `keep` stays in the current mode/hotspot (e.g. walking in the lobby). */
  focus: (pose: Pose, keep?: boolean) => void
  exitExplore: () => void
  completeFlight: (id: number) => void
  setHovered: (id: string | null) => void
  openSheet: (id: string) => void
  closeSheet: () => void
  setEnquiryInterest: (id: string | null) => void
  setViewport: (isMobile: boolean) => void
  setStageVisible: (v: boolean) => void
  setSceneReady: () => void
  setDebugFreeCamera: (v: boolean) => void
}

let flightSeq = 0
const fly = (to: Flight['to'], next: RestMode): Flight => ({ id: ++flightSeq, to, next })

/** Explore/inspect needs a desktop-class device. */
const canExplore = (s: Pick<State, 'isMobile' | 'gpuTier'>) => !s.isMobile && s.gpuTier === 'high'

export const useStore = create<State>()((set, get) => ({
  mode: 'SCROLL_INTRO',
  flight: null,
  activeId: null,
  hoveredId: null,
  sheetId: null,
  enquiryInterest: null,
  isMobile: isMobileViewport(),
  gpuTier: detectGpuTier(),
  stageVisible: true,
  sceneReady: false,
  debugFreeCamera: false,

  // SCROLL_INTRO → TRANSITIONING → EXPLORE
  enterExplore: () => {
    const s = get()
    if (s.mode !== 'SCROLL_INTRO' || !canExplore(s)) return
    set({ mode: 'TRANSITIONING', activeId: null, sheetId: null, flight: fly(explorePose, 'EXPLORE') })
  },

  // SCROLL_INTRO | EXPLORE | INSPECT → TRANSITIONING → INSPECT
  inspect: (hotspotId) => {
    const s = get()
    const pose = inspectPoses[hotspotId]
    if (!pose || s.mode === 'TRANSITIONING' || !canExplore(s)) return
    if (s.mode === 'INSPECT' && s.activeId === hotspotId) return
    set({ mode: 'TRANSITIONING', activeId: hotspotId, sheetId: null, flight: fly(pose, 'INSPECT') })
  },

  // INSPECT → TRANSITIONING → EXPLORE
  overview: () => {
    if (get().mode !== 'INSPECT') return
    set({ mode: 'TRANSITIONING', activeId: null, flight: fly(explorePose, 'EXPLORE') })
  },

  // EXPLORE | INSPECT → TRANSITIONING → EXPLORE (or back to the same INSPECT when `keep`)
  focus: (pose, keep = false) => {
    const { mode } = get()
    if (mode !== 'EXPLORE' && mode !== 'INSPECT') return
    if (keep) set({ mode: 'TRANSITIONING', flight: fly(pose, mode) })
    else set({ mode: 'TRANSITIONING', activeId: null, flight: fly(pose, 'EXPLORE') })
  },

  // EXPLORE | INSPECT → TRANSITIONING → SCROLL_INTRO
  exitExplore: () => {
    const { mode } = get()
    if (mode !== 'EXPLORE' && mode !== 'INSPECT') return
    set({ mode: 'TRANSITIONING', activeId: null, hoveredId: null, flight: fly('intro', 'SCROLL_INTRO') })
  },

  completeFlight: (id) => {
    const { mode, flight } = get()
    if (mode !== 'TRANSITIONING' || !flight || flight.id !== id) return
    set({ mode: flight.next, flight: null })
  },

  setHovered: (id) => {
    if (get().hoveredId !== id) set({ hoveredId: id })
  },
  openSheet: (id) => set({ sheetId: id }),
  closeSheet: () => set({ sheetId: null }),
  setEnquiryInterest: (id) => set({ enquiryInterest: id }),
  setViewport: (isMobile) => {
    if (get().isMobile !== isMobile) set({ isMobile })
  },
  setStageVisible: (v) => {
    if (get().stageVisible !== v) set({ stageVisible: v })
  },
  setSceneReady: () => set({ sceneReady: true }),
  setDebugFreeCamera: (v) => set({ debugFreeCamera: v }),
}))

export const selectCanExplore = canExplore
