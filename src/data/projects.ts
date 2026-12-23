import type { Project } from './types'

/**
 * PLACEHOLDER projects. Names, figures and locations are invented stand-ins
 * until VistaGreen supplies its real portfolio. Positions are campus layout
 * in metres (1 unit = 1 m) and match the Blender scene.
 */
export const projects: readonly Project[] = [
  {
    id: 'vista-one',
    service: 'development',
    registration: 'Registration no. pending',
    kind: 'tower',
    name: 'Vista One',
    type: 'Mixed-use tower',
    status: 'Under construction',
    location: 'City centre (placeholder)',
    summary:
      'The flagship: a sculpted tower wrapped in glass-railed balconies, with offices on the lower floors, residences above and a public garden at the podium.',
    specs: [
      { label: 'Height', value: '184 m' },
      { label: 'Floors', value: '42' },
      { label: 'Use', value: 'Office · Residential' },
      { label: 'Completion', value: 'TBC' },
    ],
    position: [0, 0, 0],
    rotationY: 0,
  },
  {
    id: 'green-court',
    service: 'development',
    kind: 'residential',
    name: 'Green Court',
    type: 'Residential',
    status: 'Completed',
    location: 'Riverside (placeholder)',
    summary:
      'Two mid-rise residential blocks around a shared courtyard, with deep balconies and planted terraces on every level.',
    specs: [
      { label: 'Height', value: '45 m' },
      { label: 'Homes', value: '160' },
      { label: 'Use', value: 'Residential' },
      { label: 'Completion', value: 'TBC' },
    ],
    position: [-180, 0, 180],
    rotationY: 0,
  },
  {
    id: 'vista-exchange',
    service: 'construction',
    kind: 'commercial',
    name: 'Vista Exchange',
    type: 'Commercial',
    status: 'Completed',
    location: 'Business district (placeholder)',
    summary:
      'A low, wide commercial building with large open floor plates, shaded by vertical louvres along its long facades.',
    specs: [
      { label: 'Height', value: '16 m' },
      { label: 'Floors', value: '4' },
      { label: 'Use', value: 'Office · Retail' },
      { label: 'Completion', value: 'TBC' },
    ],
    position: [180, 0, 180],
    rotationY: 0,
  },
  {
    id: 'site-04',
    service: 'construction',
    kind: 'construction',
    name: 'Site 04',
    type: 'Residential tower',
    status: 'Upcoming',
    location: 'North quarter (placeholder)',
    summary:
      'A residential tower now rising. The frame is going up floor by floor; details will be shared as the project progresses.',
    specs: [
      { label: 'Height', value: '≈ 90 m (planned)' },
      { label: 'Floors', value: '24 (planned)' },
      { label: 'Use', value: 'Residential' },
      { label: 'Completion', value: 'TBC' },
    ],
    position: [-180, 0, -180],
    rotationY: 0,
  },
  {
    id: 'hq',
    kind: 'headquarters',
    name: 'VistaGreen House',
    type: 'Headquarters',
    status: 'Headquarters',
    location: 'Head office (placeholder)',
    summary:
      'Our home base: where projects are planned, designed with our partners and managed from first sketch to handover.',
    specs: [
      { label: 'Visit', value: 'By appointment' },
      { label: 'Hours', value: 'Mon–Sat (placeholder)' },
    ],
    position: [180, 0, -180],
    rotationY: 0,
  },
]

export const getProject = (id: string | undefined) => projects.find((p) => p.id === id)
