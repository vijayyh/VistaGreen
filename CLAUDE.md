# VistaGreen — Interactive 3D Website

Real estate & construction company (towers, building projects). First online presence.
Goal: the public understands who VistaGreen is and what they build → contacts them.

## Stack
Vite + React + TypeScript + Tailwind v4 · three / @react-three/fiber / drei · gsap + ScrollTrigger · lenis · zustand · leva (debug only)
3D assets authored in Blender (via the `blender` MCP server, `.mcp.json`) → exported .glb (Draco/meshopt) into `public/models/`. Blender sources live in `blender/`.

## Commands
`npm run dev` · `npm run build` · `npm run typecheck` · `npm run preview`

## Architecture rules
- Navigation is a Zustand FSM: `SCROLL_INTRO → TRANSITIONING → EXPLORE ⇄ INSPECT`. Only guarded actions change mode.
- `CameraRig` is the ONLY thing that moves the camera. Scroll and click flights never both drive it.
- Never `setState` inside `useFrame`. Mutate refs; read transient state via `useStore.getState()`.
- All content lives in `src/data/` (waypoints, paths, hotspots, projects, partners, copy). No hardcoded copy in components.
- Placeholders use real-world scale (1 unit = 1 m) so Blender .glb files swap in 1:1.
- 2D UI lives outside `<Canvas>`; 3D only for markers and hover feedback.
- Mobile (<768px or low-GPU): simplified scroll-only story, reduced scene, no click-flight.
- `?debug=true` → leva + OrbitControls + "Copy Camera Pose JSON".

## Planned layout
```
src/app        App + Canvas/Overlay split
src/scene      Experience, CameraRig, Lighting, worlds/, objects/, hotspots/
src/ui         Navbar, IntroTypography, InfoPanel, ChapterNav, Contact, Partners, Loader
src/state      useStore (FSM), transitions
src/data       waypoints, paths, hotspots, projects, partners, copy
src/debug      DebugPanel (leva + pose copy)
src/lib        scroll (Lenis↔ScrollTrigger), device (mobile/GPU tier)
src/styles     tokens / globals
```

## Design bar
Premium, architectural, restrained. Light & soft now; realism later.
No generic AI patterns: no gradient blobs, no emoji icons, no centered-everything hero, no stock glassmorphism cards.
Fonts & palette are provisional until the VistaGreen logo arrives (`src/styles/globals.css` `@theme`).

## Definition of done (every milestone)
`npm run typecheck` + `npm run build` pass, zero console/WebGL errors, checked at desktop + 375px mobile.

## Open decisions (ask the user, don't assume)
Logo/brand · real projects & partners · live vs static 3D below the journey · contact backend · hosting · reduced-motion.
