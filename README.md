# ASTROLITH

An interactive Three.js and WebGL2 custom GLSL shader tableau combining low-poly architecture, pixel-art rendering, Ligne-Claire ink outlines, ordered Bayer dithering, and selective analog halation.

**Live Demo:** https://sebkrier.github.io/astrolith/

## Controls

- **Drag / Scroll** — Orbit and zoom freely
- **`1`–`5`** — Switch curated camera views (*Overlook*, *Citadel*, *Sanctuary*, *Orbital*, *Panorama*)
- **`M`** — Cycle atmospheric palettes (*Astral Twilight*, *Turquoise Courtyard*, *Burning Memory*, *Solstice Spires*)
- **`I`** — Toggle Ligne-Claire ink outlines & Bayer dithering
- **`Space`** — Pause / resume camera drift
- **`H`** — Hide / show HUD
- **Pixel / Audio buttons** — Cycle pixel grid scale (`2.5px` / `3.5px` / `Retro` / `Native`) or toggle generative Web Audio ambient synth

## Architecture

- **WebGL2 3-Attachment MRT Pipeline** (`src/shaders/postPipeline.js`): Single-pass Color, View-Space Normal + Depth, and Selective Emissive G-buffer, depth-blitted into a transparent pixel overlay pass for glass Fresnel domes, dancing hearth flames, and crisp 1–2px pixel particles.
- **Custom GLSL3 Shaders** (`src/shaders/`): Screen-space-derivative glowing topographic contour sea with live shadow color-shifting beneath hovering concentric spheres, faceted backlit quartz crystal caustics, Persian turquoise arabesque glaze, riveted weathered copper hull plating, and Bayer-dithered cosmic sky.

## Local Development

```bash
npm install
npm run dev
```
