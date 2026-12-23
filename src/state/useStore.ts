import { create } from 'zustand'
import { explorePose, inspectPoses } from '@/data/waypoints'
import { firstHome, floorPose, getRoom, pickerPose, residences, roomPose, type HomeId } from '@/data/residences'
import type { Pose } from '@/data/types'
import { detectGpuTier, isMobileViewport, type GpuTier } from '@/lib/device'

/** FLOOR = one storey opened up from above; ROOM = standing inside a home. */
export type TimeOfDay = 'day' | 'night'

/** Remembered between visits; the page theme follows it (App.tsx). */
const savedTime = (): TimeOfDay => {
  try {
    return localStorage.getItem('vg-time') === 'night' ? 'night' : 'day'
  } catch {
    return 'day'
  }
}

export type Mode = 'SCROLL_INTRO' | 'TRANSITIONING' | 'EXPLORE' | 'INSPECT' | 'FLOOR' | 'ROOM'
type RestMode = Exclude<Mode, 'TRANSITIONING'>

/** A camera flight request. 'intro' = wherever the scroll intro currently frames. */
export interface Flight {
  id: number
  to: Pose | 'intro'
  next: RestMode
}

interface State {
  mode: Mode
  /** Golden hour or night: scene and page theme together. */
  time: TimeOfDay
  flight: Flight | null
  /** Hotspot being inspected (or flown to). */
  activeId: string | null
  hoveredId: string | null
  /** Floor picker panel is open on Vista One. */
  pickerOpen: boolean
  /** Storey under the pointer (tower or list). */
  hoveredLevel: number | null
  /** Storey being viewed; set from FLOOR on, null when outside. */
  level: number | null
  home: HomeId
  roomId: string | null
  /** Pre-filled message for the contact form. */
  enquiryNote: string | null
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

  toggleTime: () => void
  enterExplore: () => void
  inspect: (hotspotId: string) => void
  overview: () => void
  openPicker: () => void
  closePicker: () => void
  setHoveredLevel: (level: number | null) => void
  /** Open a storey (or turn to another home / level while there). */
  viewFloor: (level: number, home?: HomeId) => void
  enterRoom: (roomId: string) => void
  /** Free walking: the visitor strolled into another room. */
  setRoom: (roomId: string) => void
  /** One step up: room → floor → tower. */
  stepOut: () => void
  /** Free navigation: fly to any pose. `keep` stays in the current mode/hotspot (e.g. walking in the lobby). */
  focus: (pose: Pose, keep?: boolean) => void
  exitExplore: () => void
  completeFlight: (id: number) => void
  setHovered: (id: string | null) => void
  openSheet: (id: string) => void
  closeSheet: () => void
  setEnquiryInterest: (id: string | null, note?: string | null) => void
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
  time: savedTime(),
  flight: null,
  activeId: null,
  hoveredId: null,
  pickerOpen: false,
  hoveredLevel: null,
  level: null,
  home: 'A',
  roomId: null,
  enquiryNote: null,
  sheetId: null,
  enquiryInterest: null,
  isMobile: isMobileViewport(),
  gpuTier: detectGpuTier(),
  stageVisible: true,
  sceneReady: false,
  debugFreeCamera: false,

  toggleTime: () => {
    const time = get().time === 'day' ? 'night' : 'day'
    try {
      localStorage.setItem('vg-time', time)
    } catch {
      // Private browsing: the choice just isn't remembered.
    }
    set({ time })
  },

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
    set({ mode: 'TRANSITIONING', activeId: hotspotId, sheetId: null, pickerOpen: false, hoveredLevel: null, flight: fly(pose, 'INSPECT') })
  },

  // INSPECT → TRANSITIONING → EXPLORE
  overview: () => {
    if (get().mode !== 'INSPECT') return
    set({ mode: 'TRANSITIONING', activeId: null, pickerOpen: false, hoveredLevel: null, flight: fly(explorePose, 'EXPLORE') })
  },

  // INSPECT (Vista One) → closer framing of the residential floors, still INSPECT
  openPicker: () => {
    const s = get()
    if (s.mode === 'TRANSITIONING' || !canExplore(s)) return
    set({ mode: 'TRANSITIONING', activeId: residences.projectId, sheetId: null, pickerOpen: true, hoveredLevel: null, flight: fly(pickerPose, 'INSPECT') })
  },
  closePicker: () => {
    if (get().mode !== 'INSPECT') return
    set({ mode: 'TRANSITIONING', pickerOpen: false, hoveredLevel: null, flight: fly(inspectPoses[residences.projectId]!, 'INSPECT') })
  },
  setHoveredLevel: (level) => {
    if (get().hoveredLevel !== level) set({ hoveredLevel: level })
  },

  // INSPECT | FLOOR | ROOM → TRANSITIONING → FLOOR
  viewFloor: (level, home) => {
    const s = get()
    if (!['INSPECT', 'FLOOR', 'ROOM'].includes(s.mode) || !canExplore(s)) return
    const h = home ?? (s.mode === 'INSPECT' ? firstHome(level) : s.home)
    if (s.mode === 'FLOOR' && s.level === level && s.home === h) return
    set({ mode: 'TRANSITIONING', activeId: residences.projectId, level, home: h, roomId: null, hoveredLevel: null, flight: fly(floorPose(level, h), 'FLOOR') })
  },

  // FLOOR | ROOM → TRANSITIONING → ROOM
  enterRoom: (roomId) => {
    const s = get()
    const room = getRoom(roomId)
    if ((s.mode !== 'FLOOR' && s.mode !== 'ROOM') || s.level === null || !room) return
    const from = s.mode === 'ROOM' ? (getRoom(s.roomId) ?? null) : null
    set({ mode: 'TRANSITIONING', roomId, flight: fly(roomPose(s.level, s.home, room, from), 'ROOM') })
  },
  setRoom: (roomId) => {
    if (get().mode === 'ROOM' && get().roomId !== roomId) set({ roomId })
  },

  // ROOM → FLOOR, FLOOR → INSPECT with the picker open
  stepOut: () => {
    const s = get()
    if (s.mode === 'ROOM' && s.level !== null) s.viewFloor(s.level)
    else if (s.mode === 'FLOOR') set({ mode: 'TRANSITIONING', roomId: null, pickerOpen: true, flight: fly(pickerPose, 'INSPECT') })
  },

  // EXPLORE | INSPECT → TRANSITIONING → EXPLORE (or back to the same INSPECT when `keep`)
  focus: (pose, keep = false) => {
    const { mode } = get()
    if (mode !== 'EXPLORE' && mode !== 'INSPECT' && !(keep && mode === 'ROOM')) return
    if (keep) set({ mode: 'TRANSITIONING', flight: fly(pose, mode) })
    else set({ mode: 'TRANSITIONING', activeId: null, pickerOpen: false, hoveredLevel: null, flight: fly(pose, 'EXPLORE') })
  },

  // EXPLORE | INSPECT → TRANSITIONING → SCROLL_INTRO
  exitExplore: () => {
    const { mode } = get()
    if (mode === 'SCROLL_INTRO' || mode === 'TRANSITIONING') return
    set({ mode: 'TRANSITIONING', activeId: null, hoveredId: null, pickerOpen: false, hoveredLevel: null, roomId: null, flight: fly('intro', 'SCROLL_INTRO') })
  },

  completeFlight: (id) => {
    const { mode, flight } = get()
    if (mode !== 'TRANSITIONING' || !flight || flight.id !== id) return
    // Back outside: the storey closes up again once the camera has landed.
    const outside = flight.next !== 'FLOOR' && flight.next !== 'ROOM'
    set({ mode: flight.next, flight: null, ...(outside ? { level: null, roomId: null } : null) })
  },

  setHovered: (id) => {
    if (get().hoveredId !== id) set({ hoveredId: id })
  },
  openSheet: (id) => set({ sheetId: id }),
  closeSheet: () => set({ sheetId: null }),
  setEnquiryInterest: (id, note = null) => set({ enquiryInterest: id, enquiryNote: note }),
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
