# VistaGreen — interactive 3D website

Website for VistaGreen, a real estate and construction company. A scroll-driven 3D story shows the
flagship tower being built floor by floor, then visitors can explore the city and the projects freely.

## Stack
Vite · React · TypeScript · Tailwind v4 · three.js / React Three Fiber / drei · GSAP ScrollTrigger · Lenis · Zustand.
3D assets are authored in Blender (`blender/vistagreen.blend`) and exported as Draco-compressed glTF to `public/models/`.

## Commands
```bash
npm install
npm run dev        # local dev server
npm run build      # production build → dist/
npm run preview    # serve the production build
npm run typecheck
```

Add `?debug=true` to the URL for the camera debug panel.

## Status
Projects, partners, figures, testimonials and contact details are placeholders until VistaGreen supplies the real content.
