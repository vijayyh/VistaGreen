/**
 * Click-flight shaping. Flights are Catmull-Rom curves from the current
 * camera position to the destination, lifted at the midpoint so the camera
 * arcs over buildings instead of cutting through them.
 */
export const flight = {
  /** Midpoint lift as a fraction of the flight's horizontal distance. */
  liftRatio: 0.22,
  /** Minimum lift in metres, so short hops still clear roofs. */
  minLift: 18,
  /** Seconds, clamped by distance. */
  minDuration: 1.8,
  maxDuration: 3.8,
  /** Metres per second used to derive duration before clamping. */
  speed: 190,
  /** Leaving the scroll story for the city: up through the clouds and back down (metres, seconds). */
  soar: 900,
  soarDuration: 5.6,
} as const

/** Pointer parallax while exploring, as a fraction of camera distance. */
export const exploreParallax = 0.025

/** Free look in explore mode. */
export const orbit = {
  dragSpeed: 0.005,
  lookSpeed: 0.0035,
  minPitch: 0.06,
  maxPitch: 1.45,
  minRadius: 25,
  maxRadius: 1750,
  /** Zooming out beyond this distance also climbs, up through the clouds (extra radians at full distance). */
  climbFrom: 640,
  climb: 0.55,
  /** After this many still seconds outdoors, the camera sways slowly around its subject (radians per second). */
  driftAfter: 5,
  driftSpeed: 0.018,
  /** It sways back and forth about 9 degrees each way, so nothing ends up blocking the view. */
  swayRate: 0.12,
} as const
