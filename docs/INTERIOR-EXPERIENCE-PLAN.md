# VistaGreen: "pick a floor, walk inside" plan

Blender first, Higgsfield second. The current look stays: colours, fonts, navbar, panels and city.

## Status

Phases 1 to 4 are built with a placeholder home, day/night included. Interior styles and phase 5 (Higgsfield) have not started.

- Home model and light: `blender/build_apartment.py`. Rebuild with
  `blender -b --python blender/build_apartment.py -- bake export stills`
  (`VG_LIGHT_SIZE=1024 VG_SAMPLES=8` gives a quick draft).
- Rooms, sizes, availability, camera positions: `src/data/residences.ts`.
- Surfaces: photographed materials and a sunset sky from Poly Haven (polyhaven.com, CC0: free for commercial use, no credit needed), tinted and resized by `blender/prepare_textures.py`. Interior maps go into `apartment.glb`, outdoor maps and the sky into `public/textures/`.
- After a new bake, run `blender -b blender/apartment.blend --python blender/smooth_light.py` to remove blotches.
- Day and night: `src/scene/timeOfDay.ts` drives sky, lamps, windows and page theme together. The day setting is golden hour. `SUN_DIRECTION` in `src/scene/palette.ts` and the sun in `build_apartment.py` must stay the same direction, or the rooms and the city disagree.
- Film look: `src/scene/materials/grade.ts` (used with and without the effects pass).
- Vista One's balconies and crown: `src/scene/objects/towerFacade.ts`; the other project buildings share `facadeKit.ts`. All placeholder designs.
- Lobby: `src/scene/objects/Lobby.tsx`, lit by the ceiling lines in `src/scene/materials/lampLight.ts`.
- Shareable addresses (`#/vista-one/30/B/kitchen`): `src/state/router.ts`.
- Project pictures in `public/projects/` and `public/og.jpg` are captured from the 3D scene. Retake them when a building or the film look changes.
- Before going live: `og:image` in `index.html` needs the full https address, and the contact form needs a backend.
- Texts: `homes` in `src/data/copy.ts`.

## What the reference videos show

| Reference video | What we take from it |
|---|---|
| POV $1,300 (three towers) | **Main flow.** Hover a floor, a card appears, click, the camera flies through the window, then walk room to room |
| Comment "3D" (Sanskar's Lab) | Floor highlight on the tower, room card, interior style switch (Empty / Luxury / Mono / Dark) |
| Floor plans are dead (Burj Al Waha) | Roof lifts off to a **dollhouse floor view**, numbered room dots, floor dropdown, day/night slider |
| Client paid $2,350 | Other floors dim while the chosen one glows, then a zoom into the living room, kitchen and bathroom |
| $2.29 site (evals.ag) | Floor list at the side, homes per floor, price and Available/Sold |
| Learn this before your competitors | **Higgsfield recipe:** 3D camera move, make first and last frame photoreal, video between them |
| Claude + Higgsfield house | Scroll-driven construction story. The site already does this in 3D |
| Purva Horizon | Scroll film: gate, lobby, front door, rooms, view, pool |
| Comment floor plan | Floor plan to Blender at real scale to photoreal walkthrough |

## Visitor flow to build

1. **Tower.** Hovering Vista One lights up one floor and dims the rest. A card shows floor, home type, size and status. A floor list does the same job.
2. **Floor.** Click: the camera flies in, floors above lift away, and the furnished floor is seen from above with numbered rooms.
3. **Room.** Click a dot: the camera drops to eye level inside. Drag to look, click the floor to walk, use room buttons to jump.
4. **Options.** Day/night, and later interior styles.
5. **Enquire.** Opens the existing contact form with that floor and home filled in.
6. **Back** always goes up one level: room, floor, tower, city.

On phones: floor list, then a still of the floor, then swipeable room pictures.

## Starting point

- The tower model has 42 separate floors (`F00` to `F41`), 4 m apart, so floors can be highlighted and lifted individually.
- The camera already flies between places and has first-person look and click-to-walk in the lobby.
- Missing: floor selection, any apartment interior, textures, baked lighting.
- The typical floor is 28 x 28 m. Structure, core and window positions come from the existing model.

## Phases

### Phase 1: floor picker (website code)
Floor data, hover highlight, card, floor list, new `FLOOR` and `ROOM` steps in the navigation state.
**Done when:** any residential floor can be picked by mouse or list, and Back works.

### Phase 2: one apartment in Blender
One typical floor at real scale: living/dining, kitchen, two bedrooms, bathroom, balcony. Walls, doors, furniture, then materials.
**Done when:** it reads clearly from above and at eye level.

### Phase 3: realistic light, light file
Bake Blender lighting into textures so the browser shows soft realistic light cheaply. Load the interior only when a floor is opened.
**Target:** interior under about 8 MB, no console errors.

### Phase 4: join them
Fly-in, floors lifting, room dots, walking limits, day/night, enquiry prefill, phone version.
**Done when:** the full flow works on desktop and at 375 px.

### Phase 5: Higgsfield
Render the first and last frame of each camera move from Blender, make them photoreal, generate the clip between them, and play it as the transition. Also photoreal stills per room.
Live 3D remains for picking and walking; generated video cannot be walked around in.

## Tools

| Tool | Use | Needed |
|---|---|---|
| Blender 5.3.1 | Building, furniture, light baking, renders | Now (installed) |
| Git, Node, FFmpeg, uv | Code, site, video conversion, Blender link | Now (installed) |
| Poly Haven, ambientCG | Free CC0 textures and some furniture | Phase 2 |
| Blender MCP add-on | Lets Claude work inside the open Blender window | Optional; scripts work without it |
| Higgsfield | Photoreal stills and transition clips | Phase 5 only |

## Risks

- **This PC has 8 GB RAM and integrated Intel graphics.** That is Blender's minimum. Close other apps while using it. Heavy bakes and renders will be slow; 16 GB or more, or another machine, would help.
- **AI images can change the design** (windows, room sizes). For real sales, check each one against the approved plan and label it "artist's impression".
- **All projects, sizes and prices are placeholders** until VistaGreen supplies real ones.
- `References/` holds other people's videos. Keep it out of the public repo.

## Needed from VistaGreen

Real floor plan (PDF/DWG/photo), floor and unit list with sizes and status, logo and brand colours, preferred interior style. Until then a placeholder apartment is used.
