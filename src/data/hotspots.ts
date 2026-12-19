import type { Hotspot } from './types'

/**
 * 3D markers in the explore city. The array order is the guided
 * chapter order (Prev / Next).
 */
export const hotspots: readonly Hotspot[] = [
  { id: 'vista-one', kind: 'project', refId: 'vista-one', label: 'Vista One', position: [0, 196, 0] },
  { id: 'lobby', kind: 'interior', refId: 'vista-one', label: 'Vista One — lobby', position: [0, 6, 33] },
  { id: 'green-court', kind: 'project', refId: 'green-court', label: 'Green Court', position: [-180, 56, 180] },
  { id: 'vista-exchange', kind: 'project', refId: 'vista-exchange', label: 'Vista Exchange', position: [180, 26, 180] },
  { id: 'site-04', kind: 'project', refId: 'site-04', label: 'Site 04', position: [-180, 52, -180] },
  { id: 'hq', kind: 'project', refId: 'hq', label: 'VistaGreen House', position: [180, 18, -180] },
  { id: 'partners', kind: 'partners', label: 'Partners & associates', position: [0, 26, 180] },
]

export const getHotspot = (id: string | null | undefined) => hotspots.find((h) => h.id === id)
