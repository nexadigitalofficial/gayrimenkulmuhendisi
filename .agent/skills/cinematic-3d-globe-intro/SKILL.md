---
name: cinematic-3d-globe-intro
description: >-
  Ultra-photorealistic Three.js WebGL 3D Earth rotation, orbital sunrise,
  HDR bloom post-processing, and stratospheric target-lock intro engineering
  (synthesized from CloudAI-X/threejs-skills, iart-ai/webgl-animation-skills,
  maomyu/motion3d-skills, and Emil Kowalski motion easing).
---

# Cinematic 3D Earth Rotation & Orbital Dive Skill

## 1. Core Architecture (Zero-CDN Modular Pipeline)
Always split 3D planetary intros into 5 decoupled modules so shaders, VFX, post-FX, camera direction, and HUD can evolve independently:
1. `static/js/nexa-intro-shaders.js` — Planetary GLSL (Earth relief bump, Fresnel ocean glint, 4-band Rayleigh sunset terminator, twinkling night cities, procedural 3D FBM close-up detail `uZoomDetail`, dual parallax cloud spheres, ISS blue-diamond limb + Polar Aurora, 5,500 twinkling stars + shooting stars).
2. `static/js/nexa-intro-fx.js` — Orbital 3D VFX (micro-scale photovoltaic satellites with camera proximity auto-fade `smoothstep(0.85, 1.32, dist)`, multi-element anamorphic sun lens flare + `getSunScreenPos(camera)`, 3D geodesic Bezier arcs with 7-segment HDR bokeh comets, target hologram lock + micro-corridor needles, stratospheric cloud-break fly-through).
3. `static/js/nexa-intro-postfx.js` — Pure Three.js `WebGLRenderTarget` multi-pass compositor (quarter-res 2-pass separable Gaussian optical bloom, 12-sample screen-space sun god-rays, edge-only anamorphic chromatic aberration, Narkowicz ACES filmic tone-mapping, graceful direct-render fallback).
4. `static/js/nexa-intro-director.js` — 4-act 6.8s IMAX camera choreography (orbital sunrise reveal → banking capital convergence → telephoto target lock → cloud-break dissolve) + procedural Web Audio sub-bass riser & lock chord.
5. `static/css/nexa-intro-cinema.css` — 2.39:1 anamorphic letterbox bars (curtain-open on `.is-leaving`), 35mm optical grain, corner viewfinder brackets, live telemetry strip, and high-contrast bottom scrim.

## 2. Hard Rules for Photorealistic Earth Rotation
- **Never use linear rotation:** Use C1-smooth cubic/smootherstep easing so Earth sweeps briskly across the orbital sunrise horizon and decelerates gracefully onto the target coordinate (`39.92°N, 32.85°E`).
- **Solve close-up pixelation in GLSL:** Inject multi-octave procedural FBM terrain normals and pinpoint golden urban-grid light sparks driven by `uZoomDetail` (`0.0 → 1.0`) as camera altitude drops below `1,500 km`.
- **Prevent near-camera photobombs:** Any orbiting satellite or ring particle must smoothly fade to `opacity: 0` when within `0.85` world units of `camera.position`.
- **Strict GPU & Memory Hygiene:** Cap offscreen DPR at `<= 1.5`, guard every WebGL1 `pow()` against negative/zero bases, and dispose every `WebGLRenderTarget`, `BufferGeometry`, `Material`, `Texture`, and `AudioContext` in `finish()`.
- **Mandatory Visual QA:** Always verify `http://127.0.0.1:5057/?intro=1` at both `1440×900` desktop (early sunrise, mid convergence, deep close-up lock) and `390×844` mobile with **0 console/WebGL/GLSL errors**.
