# VistaGreen — Interactive 3D Website

Real estate & construction company (towers, building projects). First online presence.
Goal: the public understands who VistaGreen is and what they build → contacts them.

## Stack
Vite + React + TypeScript + Tailwind v4 · three / @react-three/fiber / drei · gsap + ScrollTrigger · lenis · zustand · leva (debug only)
3D assets authored in Blender (via the `blender` MCP server, `.mcp.json`) → exported .glb (Draco/meshopt) into `public/models/`. Blender sources live in `blender/`.

## Commands
`npm run dev` · `npm run build` · `npm run typecheck` · `npm run preview`

## Architecture rules
- Navigation is a Zustand FSM: `SCROLL_INTRO → TRANSITIONING → EXPLORE ⇄ INSPECT ⇄ FLOOR ⇄ ROOM`. Only guarded actions change mode.
- `CameraRig` is the ONLY thing that moves the camera. Scroll and click flights never both drive it.
- Never `setState` inside `useFrame`. Mutate refs; read transient state via `useStore.getState()`.
- All content lives in `src/data/` (waypoints, paths, hotspots, projects, partners, copy). No hardcoded copy in components.
- Placeholders use real-world scale (1 unit = 1 m) so Blender .glb files swap in 1:1.
- 2D UI lives outside `<Canvas>`; 3D only for markers and hover feedback.
- Mobile (<560px, <768px on touch screens, or low-GPU): simplified scroll-only story, reduced scene, no click-flight.
- Day/night is one switch: `src/scene/timeOfDay.ts` (scene) + `time` in the store (page theme). New lights and materials must follow it.
- Every 3D view has a shareable hash address (`src/state/router.ts`); new views need one too.
- Shader edits to three.js chunks must match code, not comments: the packaged build strips comments.
- Mirrors and polished floors use `src/scene/materials/planarReflection.ts`: only mount them for the room being visited, they redraw the storey when the view changes.
- No freezes: shaders, textures and shapes are prepared ahead in `src/scene/warmUp.ts` (city behind the loader, homes on entering the city). The desktop scene is always drawn through `Effects.tsx`; never switch it to drawing straight to the canvas, that rebuilds every shader. Measure on the production build (`npm run preview`), not the dev server.
- Sharpness: `src/scene/SharpPass.tsx` rebuilds a full-screen picture from a smaller drawing. It must stay the last effect; change quality through `transient.renderScale` (start value in `Stage.tsx`), not the canvas dpr. Don't add FXAA/SMAA.
- Furniture is modelled and textured, never plain colour: use `soft`, `cloth`, `tube`, `turned`, `shade` in `blender/build_apartment.py`, and the `fabric` kind in `surfaceDetail.ts` for the lobby.
- Nothing may hover: cranes, floors and loads always connect to something (client request).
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
Premium, architectural, restrained. Clear late-afternoon light, blue sky, no haze. Photographed CC0 materials, baked interior light, one film grade (`src/scene/materials/grade.ts`).
Interiors are premium white (marble, pale oak, champagne brass) with real reflections; the client rejected brown/dark timber, and also all-white rooms: furniture contrasts in deep teal, ink navy and graphite with touches of gold, and shadows must stay visible (exposure in `Residences.tsx`).
No generic AI patterns: no gradient blobs, no emoji icons, no centered-everything hero, no stock glassmorphism cards.
Logo: `public/logo.svg`, supplied by VistaGreen. Use it unchanged, on light backgrounds only (never recolour or redraw). Fonts & palette (`src/styles/globals.css` `@theme`) are still provisional.

## Definition of done (every milestone)
`npm run typecheck` + `npm run build` pass, zero console/WebGL errors, checked at desktop + 375px mobile.

## Open decisions (ask the user, don't assume)
Brand colours & fonts · real floor plans & unit list · real projects & partners · live vs static 3D below the journey · contact backend · hosting · reduced-motion.
