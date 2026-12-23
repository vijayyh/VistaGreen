export type Vec3 = readonly [number, number, number]

/** A camera framing: where the camera sits, what it looks at, its vertical FOV. */
export interface Pose {
  position: Vec3
  target: Vec3
  fov: number
  /** How the visitor looks around once the camera arrives. Default 'orbit' (drag circles the target). */
  look?: 'orbit' | 'first-person'
  /** Points the flight passes through on the way (e.g. doorways). Replaces the default arc. */
  via?: readonly Vec3[]
}

export type ProjectKind = 'tower' | 'residential' | 'commercial' | 'construction' | 'headquarters'
export type ProjectStatus = 'Completed' | 'Under construction' | 'Upcoming' | 'Headquarters'

export interface Project {
  id: string
  kind: ProjectKind
  name: string
  type: string
  status: ProjectStatus
  location: string
  summary: string
  specs: ReadonlyArray<{ label: string; value: string }>
  /** Which service line the project belongs to (Services section). */
  service?: 'development' | 'construction'
  /** Regulatory registration number, shown where available. */
  registration?: string
  /** World placement of the building's base, metres. */
  position: Vec3
  /** Y rotation, radians. */
  rotationY: number
}

export interface PartnerGroup {
  title: string
  description: string
  names: readonly string[]
}

export type HotspotKind = 'project' | 'partners' | 'interior'

export interface Hotspot {
  id: string
  kind: HotspotKind
  /** Project id for kind 'project' / 'interior'. */
  refId?: string
  label: string
  position: Vec3
}
