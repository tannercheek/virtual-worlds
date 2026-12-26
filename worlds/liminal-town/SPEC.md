# SPEC — Liminal Town

> The single source of truth for **what** we are building and **why** each technical choice was made.
> Look and feel rules live in `DESIGN.md`. Build order lives in `PLAN.md`. Working rules for Claude live in `CLAUDE.md`.
> If anything here conflicts with `DESIGN.md` on a visual question, `DESIGN.md` wins. On a technical question, this file wins.

---

## 1. What this is

A small, explorable 3D town that runs in the browser and exists only to **make pictures**. It's one of the worlds on the owner's Virtual Worlds site (GitHub Pages), and it also runs locally with `npm run dev`. It's rendered in a PS1/PS2 style and built for an eerie, empty, liminal mood.

The owner's workflow:

1. Open the app (from the Virtual Worlds map, or `npm run dev` locally), pick an **area** and a **shot** (or fly the camera to a new spot and save it).
2. Pick a **mood** preset, then fine-tune fog, light, weather and the PSX look with sliders.
3. Click **Save still** for one image, or **Export loop** for a short sequence of frames that loops seamlessly. Both download straight into the owner's Downloads folder.
4. Bring the frames into **DaVinci Resolve**, add their own overlays (rain, snow, dust), loop the clip, and publish to **YouTube**.

The owner is not a 3D artist and does not want to learn Blender or a game engine. Everything is driven from the in-app panel.

### 1.1 The approved prototype

`reference/prototype.html` is a working single-file prototype that the owner approved ("the vibe is great"). It contains the renderer, shaders, procedural textures, the downtown block with the diner interior, weather, the control panel and export. **Phase 1 of the plan ports it into the real project with matching output.** It's a read-only reference. Never edit it.

`reference/approved-renders/` holds frames rendered from the prototype. `reference/moodboard/` holds the owner's four reference images (described in `DESIGN.md` §2).

---

## 2. Scope

### 2.1 Version 1 (must have)

- The full PSX rendering pipeline from the prototype (low-res render, vertex wobble, affine texture warp, per-vertex lighting, fog, colour-depth reduction with ordered dither, grain, vignette, grade).
- A town of connected areas: **Downtown** (with the diner interior), **Gas station**, **Motel** (with a room interior), **Apartment blocks** (with an apartment interior), **Park**, **Suburbs** (with a cul-de-sac), **School**, **Forest** (with a trail) and a **Lakeside overlook**. Layout in §9.
- Weather and atmosphere: rain, snow, snow on the ground, wet streets, wind, drops on window glass, fog, ground mist, horizon glow and sky silhouettes. All are sliders and all are loop-safe.
- Mood presets (built-in plus user-saved), saved shots grouped by area, copy and paste of settings.
- Exports as plain browser downloads: PNG stills (settings stored inside) and PNG-sequence loops in one `.zip` at 1080p or 4K, with a metadata file.
- Runs on the Virtual Worlds site (GitHub Pages) and locally, with the same features in both.
- Optional CC0 model packs (cars, furniture, nature, city kits). Every model has a procedural fallback, so the app always works without them.

### 2.2 Later (nice to have, only after v1)

- Optional: encode loops to a ProRes `.mov` with `ffmpeg`. Since saving happens in the browser (§13, D18), this would need a separate local helper. (PLAN 7.6.)
- **Holidays (PLAN Phase 6, first):** an optional `holiday` layer of subtle decorations, Christmas first, scaled by `clutter` (DESIGN §18).
- Lightning flashes at fixed loop times, loop-safe camera moves like Neon Coast's (including handheld sway), and an "animation step" for choppy PS1-style motion.
- Extra interiors: laundromat (built: PLAN 4.1 and 7.7), gas station store (built: PLAN 7.8), school hallway (built: PLAN 7.9).
- A top-down map view with click-to-teleport. (Built: PLAN 7.4, §6.9.)
- A person the owner can place anywhere and save with a shot, with a better CC0 model; a first-person walk mode (built: PLAN 7.10, §6.9); and a third-person view that follows the person (PLAN 7.5, 7.11). A simple resting animation for him: breathing, or shifting his weight. (Built: PLAN 7.5b.) The order is in PLAN Phase 7.

### 2.3 Out of scope

Gameplay, physics (beyond walk mode's own small jump, D79), audio, mobile support, browsers other than Safari, Chrome and Edge, VR, realistic or PBR rendering, AI-generated assets, and any asset that isn't CC0.

---

## 3. Output specification

| Item | Value | Why |
|---|---|---|
| Aspect ratio | **16:9**, no letterbox bars | YouTube's standard player shape; bars baked into the video hurt how it resizes. |
| Export sizes | **3840×2160 (default)** or 1920×1080 | 4K is a YouTube standard size, and a higher-resolution source survives YouTube's re-encode better. That matters a lot for dither and grain. |
| Internal render sizes | 384×216, **480×270 (default)**, 640×360, 960×540 | Each one scales up to both 1080p and 2160p by a **whole number**, so the pixels stay perfectly square and crisp. |
| Upscale method | Nearest neighbour, integer factor, done in-app before writing the file | No smoothing in Resolve or YouTube. Resolve should never need to resize. |
| Frame format | PNG, 8-bit RGB, sRGB, no alpha | Universal, lossless, and Resolve reads it as an image sequence. |
| Frame naming | `frame_00000.png`, `frame_00001.png`, … | Five-digit zero padding, starts at 0, no gaps. |
| Loop length | 2–20 s in 0.5 s steps | With 24 or 30 fps this always gives a whole number of frames. |
| Frame rate | **24** or 30 fps | Must match the Resolve timeline. |
| Seamless | The frame after the last one is pixel-identical to `frame_00000` | Every animation is periodic over the loop (§6.2). |

### 3.1 DaVinci Resolve workflow (for the owner, also used in README)

1. Create the project with the timeline at **3840×2160** (or 1920×1080 to match the export) and the **same fps as the export**.
2. On the **Media** page, open the loop folder in Media Storage. If the frames show up as separate stills, use the **three-dot menu** in Media Storage and switch to showing **image sequences** (not individual frames). Then drag the sequence into the Media Pool as **one clip**.
3. Put the clip on the timeline and duplicate it end-to-end as many times as needed. The joins are invisible.
4. Add overlays on tracks above it.
5. Deliver as H.264 or H.265 MP4 at 3840×2160, BT.709, at the timeline frame rate.

---

## 4. Technology

| Part | Choice | Version (pin exactly at scaffold time) |
|---|---|---|
| Language | TypeScript, `strict: true` | 7.x |
| Dev server and bundler | Vite | 8.x |
| 3D | three.js `WebGLRenderer` + `ShaderMaterial` (GLSL) | **0.187.0** (the prototype was checked and renders identically on it) |
| Unit tests | Vitest | 5.x |
| Browser tests | Playwright (Chromium) | 1.65.x |
| UI | Plain DOM and CSS (no React or other framework) | — |
| Runtime dependencies | `three` only | Ask the owner before adding anything else. |
| Hosting | GitHub Pages, built and published by GitHub Actions (§4.1) | — |

**Why these choices:** the prototype already proves this exact stack. A plain-DOM panel generated from a parameter schema is simple enough that a framework only adds weight. Vite builds the TypeScript into plain files that GitHub Pages can serve.

Browser: current **Safari, Chrome or Edge**, on the Virtual Worlds site or locally. Saving is plain downloads, which all three handle (§6.12). The automated tests run in Chromium. Where Safari is known to differ, a test imitates it (for example, `ResizeObserver` refusing `device-pixel-content-box`). The app loads only its own files and makes no requests to other sites, and fonts are bundled locally (Archivo, via `@fontsource/archivo`, which is the one pre-approved extra package).

### 4.1 Hosting and publishing

This project is the `worlds/liminal-town/` folder of the owner's **virtual-worlds** repo (github.com/tannercheek/virtual-worlds). The rest of that repo is the Virtual Worlds site: a map page where each world is an island. It has no build step of its own, and other worlds can be plain HTML files.

- **Publishing:** a GitHub Actions workflow at the repo root (`.github/workflows/pages.yml`) runs on every push to `main` and calls `scripts/build-site.mjs`, which is shared by every world. Plain worlds are copied as they are. A world folder with a `package.json` (like this one) is installed, checked (`npm run typecheck` and `npm test`), built (`npm run build`), and its `dist/` is published in place of its source. If a check fails nothing is published, so the live site keeps the last good version. The repo's Pages source is set to "GitHub Actions". No built files are committed.
- **Address:** https://tannercheek.github.io/virtual-worlds/worlds/liminal-town/, reached from the map.
- **Subfolder build:** Vite's `base` is `'./'`, so every file the app loads uses a relative path and works at any address.
- **Back link:** the built page loads the site's `shared/world-kit.js` (added by a small plugin in `vite.config.ts`), which adds a "Worlds" link back to the map. It isn't loaded under `npm run dev`, where there's no map.
- **Locally:** `npm run dev` for work. `npm run preview` builds the whole site into `_site/` at the repo root (git-ignored) the same way, and opens it, so the map and the back link work exactly as they will online.

---

## 5. Project layout

The paths below are relative to `worlds/liminal-town/` in the virtual-worlds repo.

```
liminal-town/
├─ CLAUDE.md  SPEC.md  DESIGN.md  PLAN.md  README.md
├─ reference/                 # read-only: prototype.html, approved-renders/, moodboard/
├─ assets/
│  ├─ models/                 # owner drops downloaded CC0 packs here (see §10)
│  │  ├─ kenney/<pack>/       # e.g. kenney/car-kit/
│  │  └─ quaternius/<pack>/
│  ├─ textures/               # optional PNG overrides for procedural textures (same name = override)
│  └─ ASSETS.md               # generated: which files are used, source URL, licence
├─ presets/                   # built-ins only, bundled into the app (the owner's own stay in the browser, §6.11)
│  ├─ moods/*.json            # built-in moods
│  └─ shots.json              # built-in shots
├─ tools/                     # runs in Node only: the build's model-file search (models-plugin.ts) and assets:report
├─ scripts/ (repo root)       # build-site.mjs, shared by every world (§4.1)
├─ src/
│  ├─ main.ts                 # boot: renderer, world, UI, main loop
│  ├─ engine/
│  │  ├─ renderer.ts          # low-res target, resize/fit, render(t01, frame)
│  │  ├─ post.ts              # quantise, dither, grain, vignette, grade, lift
│  │  ├─ psx-material.ts      # material factory + shared global uniforms
│  │  ├─ shaders/             # *.glsl chunks: common, psx.vert, psx.frag, rain, snow, glass, water, sky, wire
│  │  ├─ lights.ts            # registry + per-frame selection
│  │  ├─ clock.ts             # loop maths, periodic noise, seeded RNG
│  │  ├─ weather.ts           # rain, snow, glass drops, dry volumes
│  │  ├─ sky.ts               # gradient, horizon glow, silhouette rings
│  │  ├─ water.ts
│  │  ├─ camera.ts            # fly and walk controls, shots
│  │  ├─ camera-move.ts       # loop-safe camera moves (§6.9)
│  │  ├─ camera-room.ts       # keeps a camera move out of walls
│  │  ├─ surfaces.ts          # the town's triangles near a point (camera-room.ts, landing.ts)
│  │  ├─ surface-index.ts     # the same triangles sorted by place, quick enough for every frame (walking.ts)
│  │  ├─ contact.ts           # what an upright body touches
│  │  ├─ cut-box.ts           # cuts a box out of a mesh, such as a door out of its wall
│  │  ├─ map-camera.ts        # looks straight down, for the town map and the tests' plans
│  │  ├─ batch.ts             # merge static meshes by material
│  │  ├─ names.ts             # the safe-name rule for files and presets
│  │  ├─ download.ts          # hands a file to the browser as a download
│  │  ├─ png-text.ts          # stores a still's settings inside its PNG
│  │  ├─ io.ts                # typed save/load functions for presets and downloads (§6.12)
│  │  ├─ loop-file.ts         # a loop's zip: frames, render.json, README.txt (used through io.ts)
│  │  ├─ png.ts               # PNG writer with the whole-number nearest upscale built in
│  │  ├─ zip.ts  crc32.ts     # stored zip writer, and the checksum PNG and zip share
│  │  └─ export.ts            # still + loop export: file names, frame loop, cancel
│  ├─ world/
│  │  ├─ textures/            # procedural texture generators (PixelBuffer + recipes)
│  │  ├─ kit/                 # box, ground, quad, windows, gable, cyl, tree, wires … (pure builders)
│  │  ├─ props/               # one file per prop family, each with procedural fallback
│  │  ├─ decals/              # cracks, stains, puddles, leaves, litter, weeds, posters
│  │  ├─ holiday/             # the Christmas layer: where things go, their shapes, textures (6.1, rooms 6.2)
│  │  ├─ assets/              # model loader, PSX conversion, manifest
│  │  ├─ layout.ts            # world map: zones, roads, intersections (data)
│  │  ├─ buildings.ts         # every building's outline and doors (data), for the town map
│  │  ├─ landing.ts           # where a click in the town map puts the camera
│  │  ├─ walking.ts           # walk mode: moving, jumping, the eye's height, the bob
│  │  ├─ footing.ts           # what someone walking stands on, can get onto and would touch
│  │  ├─ doorways.ts          # the walk-in rooms and their doors (data)
│  │  ├─ door-swing.ts        # how far open each door is for someone walking
│  │  ├─ doors.ts             # draws the open ones
│  │  ├─ person.ts            # the placed person's mesh
│  │  ├─ resting.ts           # when he breathes, and which foot his weight is on
│  │  ├─ placing.ts  place-person.ts   # what a click in the picture stands or sits him on
│  │  └─ zones/               # downtown.ts, diner.ts, gas-station.ts, motel.ts, … one per area
│  ├─ state/
│  │  ├─ params.ts            # parameter schema (single source for UI, presets, validation)
│  │  └─ moods.ts             # load/validate/apply moods
│  └─ ui/
│     ├─ panel.ts  fold-all.ts  shots.ts  transport.ts  toast.ts  hud.ts  presets-row.ts  export-buttons.ts  frame-guides.ts
│     ├─ town-map.ts  map-view.ts   # the M map, and its sums
│     ├─ walk-mode.ts         # Walk or Fly: the V key and its two buttons
│     ├─ person.ts  place-person.ts # the Person section, and placing by click and drag
│     └─ style.css
└─ tests/
   ├─ unit/*.test.ts
   ├─ e2e/*.spec.ts           # plus *.shots.ts (contact sheets) and *.measure.ts (export speed)
   ├─ files.ts                # independent PNG and zip readers the tests check exports with
   ├─ golden/                 # prototype parity images (downtown at Clutter 0, stand-in models; D32, D36)
   └─ artifacts/              # git-ignored: screenshots for review
```

Module size guideline: keep files under about 400 lines. Zones are data plus calls to kit, prop and decal builders. They contain no shader code.

---

## 6. Core systems

### 6.1 Rendering pipeline

1. The scene renders into a **low-res render target** (the chosen internal size), with nearest filtering and a depth buffer.
2. A **post pass** draws that target onto the canvas at the same low-res size: contrast, brightness, saturation, black lift, vignette, grain (seeded per frame), then quantisation to `bits` per channel with a 4×4 Bayer ordered dither.
3. The canvas is shown with CSS `image-rendering: pixelated`, using integer scaling where possible.
4. Global settings: `THREE.ColorManagement.enabled = false`, `renderer.outputColorSpace = LinearSRGBColorSpace`, `antialias: false`, `preserveDrawingBuffer: true`, pixel ratio 1. All colours and textures are treated as display values, as on the PS1.
5. **No** mipmaps, **no** texture filtering, **no** MSAA/FXAA, **no** shadows (light pools come from vertex lighting), **no** PBR materials. Every visible surface uses the PSX material or one of the PSX special shaders.

### 6.2 Time and loops (determinism)

- `L` = loop seconds and `fps` = frames per second. `N = L × fps` is always a whole number (enforced by the allowed values).
- Every frame is rendered from **`t01 = frame / N`**, a number from 0 up to (not including) 1. In preview, `t01 = (elapsed mod L) / L`.
- **Every** time-varying value is a function of `t01` that repeats exactly at 1:
  - sines and cosines use `2π · k · t01` with **integer** `k = max(1, round(L × rate))`;
  - flicker and gusts use **periodic value noise** `pnoise(t01, cycles, seed)` (wraps at `cycles`);
  - rain and snow use `fract(t01 × n + seed)` with integer `n` per particle;
  - scrolling textures move a whole number of tiles per loop.
- Grain uses `frame mod 997` as its seed.
- **Animation step** (`animStep`, step 7.1): with a step `s` of 2, 3 or 4, every frame is drawn at the start of its group, `t01 = floor(frame / s) · s / N`, so all motion, grain included, moves only every `s` frames. The rounding is done once, where `main.ts` hands `t01` to the renderer, so the preview, stills and exports agree. The seam holds as long as `s` divides `N`. At 24 fps it always does. At 30 fps, 3 always does, 2 needs a whole number of seconds and 4 an even number. Export loop refuses anything else with a message that names a loop length that works. Off (1) leaves `t01` untouched.
- **Forbidden in anything that affects a rendered frame:** `Math.random`, `Date.now`, `performance.now`, unseeded noise and frame-rate-dependent integration. World generation uses seeded RNG (mulberry32), seeded per zone, so the town is identical every launch.
- The light selection (§6.4) depends only on where the still view is, so it's stable for the whole loop, camera moves included (§6.9).

### 6.3 PSX material

A single factory, `psxMaterial(options)`, returns a `ShaderMaterial` whose uniforms include **shared references** to global uniform objects. Changing a global changes every material.

Options: `map`, `color`, `emissive`, `tile` (metres per texture repeat, number or [u,v]), `interior`, `sway`, `wet` (receives wetness and snow), `alphaTest`, `twoSided`, `unlit`, `windows` (enables the lit-window attribute path), `side`.

The vertex stage does all lighting (Gouraud): ambient, moon or sun direction, up to `MAX_OUT` outdoor point lights with a squared linear falloff, plus `MAX_IN` interior lights for interior materials. Outdoor light reaching interior surfaces is scaled by `leak` (0.3). It also computes the wet specular highlight, exponential-squared distance fog (interior surfaces use 22% density, rising to 45% for a street-level room seen from outside its building, 70% at the school: D75–D77), ground mist (§6.7), foliage sway, and **vertex snapping** in clip space to a grid of `renderSize / snap`. UVs are passed both normally and pre-multiplied by `w` for the **affine** mix.

The fragment stage mixes affine and perspective UVs by `affine`, samples with nearest filtering, applies alpha test, darkens for wetness, blends snow cover onto up-facing outdoor surfaces, adds emissive and lit-window light, then fog.

**Lit windows** are batched quads with a per-vertex `aWin = (tint.rgb, rand)`. A window is lit when `rand < windows` (the slider). Texture alpha 255 means frame and alpha 128 means glass. The glass RGB holds the blinds or curtain pattern that shows when the window is lit.

### 6.4 Lights

- The registry holds every light: `{ pos, range, color(): Color, intensity(t01): number, kind, interior?: boolean, seenFrom?(eye): boolean }`. A light whose `seenFrom` says no is left out of the choice below, so a room shut inside a building takes no slot from the rooms in view (D77).
- Each frame, the **16 outdoor lights** whose spheres come closest to the still view (the camera, before any camera move; distance − range, ties broken by id) are uploaded. So are the **4 interior lights** closest to the camera. Unused slots are black.
- Emissive surfaces (lamp heads, signs, fixtures, screens) read their light's current colour × intensity, so the fixture and its light always flicker together.
- `MAX_OUT = 16` and `MAX_IN = 4` are compile-time defines. Changing them recompiles shaders, so treat them as constants.

### 6.5 Weather

| Effect | How | Loop safety |
|---|---|---|
| Rain | Up to 9,000 line segments, positions computed in the shader inside a camera-centred, world-wrapped box (40×16×40 m), lit by nearby lights and fogged | Each drop falls `n` full box-heights per loop, with integer `n ∈ {base, base+1}` and `base = round(L × 9.5 / 16)` |
| Snow | Up to 7,000 points of 1–4 px. Each flake lives one cycle (1 or 2 per loop), fades in and out, sways with integer frequency | `fract(t01·n + seed)` |
| Dry volumes | Up to 8 boxes (the 8 nearest to the camera) where rain and snow are discarded: every interior | — |
| Glass drops | Window-glass shader: two droplet layers, one scrolling a whole tile per loop; strength = `max(rain, snow × 0.3) × drops` | Integer scroll |
| Wet streets | `wet`: darkens albedo and adds per-vertex specular from lights on `wet` materials. Puddle decals appear only when `wet > 0` | Static |
| Snow cover | `snowCover`: up-facing outdoor surfaces blend toward snow white | Static |
| Wind | Drives foliage sway, wire sway, rain slant and snow drift | Integer frequencies |
| Lightning | `lightning` (step 7.3, `engine/lightning.ts`): sheet lightning with no bolt. At 1, about one flash every 4 s; any amount above 0 gives at least one per loop. A flash is two flickers 0.21 s apart, over in 0.92 s. It lights the sky behind clouds that show only then (`lightningSky` in `horizon.glsl`, mirrored by water), blends the fog towards `#9aa8c0`, and lights the town, rain and snow from its own side of the sky. Interiors get the outdoor `leak` share. The brighter the mood, the less it adds | Each flash has a seeded moment in its own equal share of the loop, and starts and ends inside it, so the join is always dark |

### 6.6 Sky

A large sphere follows the camera and is drawn first without writing depth. It has a vertical gradient from `fogColor` at the horizon to `skyColor` overhead, plus a **horizon glow** band (`horizonColor`, `horizonGlow`) that can be stronger in one direction (`glowDir`, set per area so the lake's glow sits over the mountains).

**Silhouette rings** are flat cut-out bands at 250–450 m, tinted toward the fog: mountains (north, behind the lake), treelines (all around), and the town **water tower** and a **radio mast** with a red beacon that blinks (integer cycles). They're there so the edge of the world reads as land, not void.

### 6.7 Atmosphere extras

- **Ground mist:** an extra fog term that is strongest near the ground and fades over `mistHeight` metres. It's added to the distance fog, so distant low areas (the lake, the field) sink into white.
- **Black lift:** a post-pass floor that keeps the darkest pixels from reaching pure black. The references have lifted blacks.

### 6.8 Water

A subdivided plane (1–2 m grid) using a water shader. It's dark and slightly mirrored: the colour mixes a deep tone with `fogColor` and the horizon glow based on view angle, and point lights give stretched specular streaks. Ripples are a scrolling normal-noise texture moving whole tiles per loop. Rain adds ring ripples on a periodic schedule. Used for the lake, the park pond and large puddles.

### 6.9 Camera and shots

- Free-fly controls (or walking, below): drag to look, WASD to move, Q/E for down/up, Shift for faster, arrow keys to turn, wheel to dolly. While a text field has focus, keys type into the field instead of moving the camera.
- **Shot:** `{ id, name, area, p:[x,y,z], yaw, pitch, fov, mood?, person?, move? }`. `person: { who, pose, p:[x,y,z], facing, resting? }` is the placed person (step 7.5, below): `who` is `hoodie` or `suit`, `pose` is `standing`, `pockets`, `looking-up` or `sitting`, `facing` is whole degrees (0 south, 90 east), and `resting` is `still`, `breathing` or `shifting` (step 7.5b; left out, he's still). Opening a shot without one shows nobody, and "Save this view" keeps the one on screen. The older `figure: true` still opens, as someone at the lakeside wall. Built-in shots live in the project's `presets/shots.json` and ship inside the app. The owner's own shots are saved as described in §6.11. Built-ins have `"builtin": true`, and deleting one hides it rather than removing it (the hidden ids are saved with the owner's shots). "Show N hidden" brings every hidden built-in back. The owner's own shots are named "View 1", "View 2", … when saved, keep the mood the panel shows as their default mood, and are deleted by ×. A saved view goes into the area the Shots list shows.
- **Shot browser** (step 5.1, §13 D55): an area list, then a strip for the shot last opened, then a two-column grid of that area's thumbnails. Clicking a thumbnail opens the shot. Any shot, built-in or own, can be renamed (✎), given a **default mood** (opening the shot applies it; "None" keeps the mood as it is; choosing one for the open shot applies it straight away) and moved within its area (◀ ▶, or by dragging its thumbnail). A changed built-in shows **Reset**, which puts its name, mood and place back as shipped. Built-in records never change: the owner's changes to them are kept beside them (`shotEdits`, `shotOrder`, §6.11).
- **Thumbnails:** each shot is drawn at the start of the loop in its default mood (Sodium night when it has none) with every other setting at its default, at 384 × 216, then halved to 192 × 108 by averaging. They're drawn on demand, one at a time between preview frames and never during an export, only for the area shown, and kept in the browser's IndexedDB (database `liminal-town-thumbnails`, not `liminal-town`, which browsers that ran the old save-folder bridge still hold) with a key of everything they're drawn from: the view, the person, the mood's values, and a fingerprint of the town (app version, mesh and vertex counts, so a new area or a model pack redraws them). A rename or a move keeps the picture. They're a cache, not part of the backup.
- Yaw is the turn left or right (0 looks north, along −z; it grows turning left) and pitch the tilt (±1.5 rad at most). Built-in shots copy the prototype's position and target, converted with its `aim()`. The fly speeds are the prototype's: 2.6 m/s, 9 m/s with Shift, 0.0035 rad per pixel dragged, arrow keys 1.2 rad/s (turn) and 0.9 rad/s (tilt), wheel 0.004 m per pixel.
- **Camera moves** (step 7.2, D67): the camera is still unless `camMove` is on. `engine/camera-move.ts` turns the still view, the move, its amount and `t01` into the view to draw, with nothing else involved. Every move starts from the still view and returns to it exactly, `camCycles` whole times per loop. At amount 1: handheld drift stays within 0.02 m and 0.3°, dolly goes 0.8 m in, truck 0.5 m to each side, orbit swings 0.06 rad each way round a point 8 m ahead, and crane rises 0.6 m, tipping down 0.03 rad. The amount multiplies these, up to 3.
  - `main.ts` moves the camera only while a frame is drawn, so flying, saved views, file names and copied settings always hold the still view. Thumbnails are drawn with the move off.
  - Which lights, areas and dry volumes are in use, whether the person shows, and where the box of rain and snow sits are all decided from the still view, so nothing switches on or off mid-loop.
  - **Walls** (`engine/camera-room.ts`): a move that would come closer to a surface than the corners of the lens's near edge plus 5 cm is made smaller as a whole until it fits, and the Camera section says so. Clutter and holiday pieces aren't counted, so their sliders never change a move; a browser test checks that no move from a built-in shot meets them.
  - A shot keeps a move as `move: { kind, amount, cycles }`. The open shot's strip shows it, with **Keep this move** (or **Keep it still**). A shot without one opens with the camera still, as it opens without a person. A built-in's kept move is stored in `shotEdits`.
- **Town map** (step 7.4, D69): M opens the town from straight above over the whole app (`ui/town-map.ts`), drawn by the app's own renderer into a picture of its own, in even daylight with no fog, whatever the mood. Every setting is put back at once, and the preview waits while the map is open. The map is a page element, so it's never in a still or a loop.
  - It marks every shot in the Shots list that stands within the map's edge (x ±450, z −700 to 450). Marks that would overlap are pushed apart. A mark opens its shot as its thumbnail does.
  - A click on a spot lands there exactly, 1.6 m above what's underfoot (paving, a step, the hills, the water), level, with the direction and field of view kept. If something is within 0.35 m of the eye or the waist, or the spot is inside a car or the like, it lands at the nearest clear spot (`world/landing.ts`).
  - A click on a building lands 4 m out from its nearest door, facing it. `world/buildings.ts` lists every building's outline and doors. **A new building must be added there**: a browser test clicks a 6 m grid over every area and fails if any click lands inside something.
- **Walking** (step 7.10, D78): V, or Fly and Walk at the top of the Camera section, swaps flying for walking. It's a way of getting about, not a setting: no shot, mood or copied setting holds it, and the app always starts flying.
  - The eye stays 1.6 m above what's underfoot, easing up and down kerbs and stairs. Up to 0.4 m is stepped up, anything higher is in the way, and an edge is walked off, not stopped at. W, A, S and D go along the level wherever the camera looks, at 2.6 m/s, or 6 m/s with Shift. The wheel walks. Q and E do nothing.
  - `world/walking.ts` moves a round body 0.6 m wide against the town's own drawn triangles, so **anything newly built is in the way without being listed**. Chain-link and glass count, leaves and litter don't, and a pine counts at its trunk (`setSolidPart`). The person doesn't count. Clutter is in the way if it's over 0.4 m, and is never stepped onto, though what's in the way can be jumped onto. The lake and the pond stop you at their edge.
  - **Jumping** (step 7.10b, D79): Space, in walk mode only. The feet rise 0.5 m and fall at a real 9.8 m/s², the same at any frame rate, and you steer as on the ground. In the air they're drawn up another 0.35 m to get onto anything with a top at least 0.1 m deep. A fence has none, so it can't be jumped, not even from a kerb. Half off an edge, you slide clear of it. Your head stops at a ceiling, ducks under a door's top, and leans round a sill. The picture dips up to about 5 cm on landing, which like the bob is never kept. What's underfoot and in the way is worked out in `world/footing.ts`.
  - `engine/surface-index.ts` sorts each mesh's triangles into 4 m squares the first time anyone comes near it, so a step costs well under 1 ms.
  - **Doors:** the walk-in rooms and their doors are listed in `world/doorways.ts`. **A new walk-in room must be added there**, or it can't be entered. A door swings open, away from you, from 3 m off (4.4 m running), and shuts behind you at 4.6 m (`world/door-swing.ts`). An open leaf is in the way.
  - **Drawing them:** the town is always built with its doors shut. While a frame with an open one is drawn, `world/doors.ts` cuts whatever is in the doorway out of the town (`engine/cut-box.ts`), hangs it on the hinges, and puts everything back straight after. So a shut door is exactly the picture it always was, nothing else that reads the town finds a hole in it, and a wreath swings with its door. A curtain reaching across a door is drawn aside.
  - A still or a loop exported while walking keeps an open door as it stands, the same in every frame. Shots, thumbnails and flying always have them shut: no shot holds a door.
  - Pressing V stands you where the camera is, or up to a few steps aside if there's no room, looking the same way (levelled, if it came down from the air). Over a building or inside its walls, it puts you outside the door, as the map does. Pressing V again leaves the camera exactly where it is.
  - A shot opened while walking stays exactly as it was framed until you set off. Then you stand up in it.
  - The bob (up to 1.8 cm walking, 3 cm running) is added only while the preview draws, so saved views, stills, loops and thumbnails never have it. V is refused during an export.

### 6.10 Parameters (the schema)

`src/state/params.ts` holds **one** schema array that drives the UI panel, preset validation, copy/paste, and export metadata. Each entry has `{ key, label, group, type: 'range'|'color'|'select', min, max, step, default, phase }`. Unknown keys in a preset are ignored with a warning. Missing keys keep their current value.

| Group | Key | Label | Range / options | Default |
|---|---|---|---|---|
| Atmosphere | `mood` | Mood preset | moods in `presets/moods` | `sodium-night` |
| | `fog` | Fog density | 0.012–0.15 | 0.045 |
| | `fogColor` | Fog / horizon colour | colour | `#2d2620` |
| | `skyColor` | Sky colour (overhead) | colour | `#0a0a0e` |
| | `horizonColor` ³ | Horizon glow colour | colour | `#d9a35a` |
| | `horizonGlow` ³ | Horizon glow | 0–1 | 0 |
| | `ambientColor` | Ambient colour | colour | `#2a2c36` |
| | `ambient` | Ambient strength | 0–1.5 | 0.55 |
| | `moonColor` | Moon / sun colour | colour | `#6f7f9f` |
| | `moon` | Moon / sun strength | 0–1.5 | 0.25 |
| | `mist` ³ | Ground mist | 0–1 | 0 |
| | `mistHeight` ³ | Mist height (m) | 0.5–10 | 3 |
| Weather | `rain` | Rain | 0–1 | 0 |
| | `snow` | Snow | 0–1 | 0 |
| | `snowCover` | Snow on ground | 0–1 | 0 |
| | `wet` | Wet streets | 0–1 | 0 |
| | `wind` | Wind | 0–1 | 0.35 |
| | `lightning` ⁹ | Lightning | 0–1 | 0 |
| | `drops` | Drops on window glass | 0–1 | 0.6 |
| Lights | `lampColor` | Streetlight colour | colour | `#ff9a3c` |
| | `lamp` | Streetlights | 0–2 | 1 |
| | `lampFlicker` | Streetlight flicker | 0–1 | 0.6 |
| | `windows` | Lit windows | 0–1 | 0.22 |
| | `interiorColor` | Interior light colour | colour | `#d8f0e0` |
| | `interior` | Interior lights | 0–2 | 1 |
| | `interiorFlicker` | Interior flicker | 0–1 | 0.4 |
| | `signs` | Signs & storefronts | 0–1.5 | 1 |
| | `holidayLights` ⁶ | Holiday lights | 0–1.5 | 1 |
| Detail | `clutter` ² | Clutter density | 0–1 | 0.6 |
| | `holiday` ⁶ | Holiday | Off / Christmas | Off |
| Person | `person` ⁴ | Person | Nobody / Man in a hoodie / Man in a suit (stored as `off`, `hoodie`, `suit`) | Nobody |
| | `personPose` ⁴ | Pose | Standing / Hands in pockets / Looking up / Sitting (stored as `standing`, `pockets`, `looking-up`, `sitting`) | Standing |
| | `personResting` ⁴ | Resting | Still / Breathing / Shifting his weight (stored as `still`, `breathing`, `shifting`) | Breathing |
| | `personFacing` ⁴ | Facing | 0–359° | 0 |
| | `personX`, `personY`, `personZ` ⁴ | (no control: set by clicking in the picture) | metres | 0 |
| PSX look | `res` | Render resolution | 216 / 270 / 360 / 540 | 270 |
| | `snap` | Vertex wobble | 0–3 (step 0.25) | 1 |
| | `affine` | Texture warp | 0–1 | 0.6 |
| | `bits` | Colour depth (bits) | 3–8 | 5 |
| | `dither` | Dither | 0–1.5 | 0.8 |
| | `grain` | Grain | 0–0.3 | 0.05 |
| | `vignette` | Vignette | 0–1.5 | 0.5 |
| | `sat` | Saturation | 0–1.5 | 0.85 |
| | `contrast` | Contrast | 0.5–1.6 | 1.05 |
| | `bright` | Brightness | −0.3–0.3 | 0 |
| | `lift` ³ | Black lift | 0–0.15 | 0 |
| Camera | `fov` | Field of view | 20–100 | 55 |
| | `camMove` ⁸ | Camera move | Off / Handheld drift / Dolly in and back / Truck side to side / Orbit swing / Crane up and back (stored as `off`, `handheld`, `dolly`, `truck`, `orbit`, `crane`) | Off |
| | `camAmt` ⁸ | Move amount | 0–3 (step 0.05) | 1 |
| | `camCycles` ⁸ | Moves per loop | 1–4 | 1 |
| Loop & export | `loop` | Loop length (s) | 2–20 (step 0.5) | 6 |
| | `fps` | Frame rate | 24 / 30 | 24 |
| | `animStep` ⁷ | Animation step | Off / 2 / 3 / 4 frames (stored as 1–4) | Off (1) |
| | `out` | Output size | 1080 / 2160 | 2160 |

The `phase` column in code recorded when each key was built. Superscripts here: ² was added in Phase 2, ³ in Phase 3, ⁴ in step 7.5, replacing step 4.9's `figure` (set by each shot, and never part of a mood; settings copied with the old `figure` still paste), ⁶ in step 6.1 (never part of a mood or a shot, D58), ⁷ in step 7.1 (never part of a mood or a shot, D66), ⁸ in step 7.2 (set by each shot, and never part of a mood, D67), ⁹ in step 7.3 (part of a mood, like the rest of the weather, D68). Every key is now built and shown in the UI. Phase 7 adds its own keys as each step is built.

### 6.11 Presets

- **Built-ins** (shots and moods) are part of the project, in `presets/`. They're bundled into the app at build time and can't be changed from the app.
- **The owner's own** shots and moods, and the list of hidden built-ins, are kept in the browser's storage.
- **Back up** downloads them all as one file, `liminal-town-presets_<YYYY-MM-DD>.json`: `{ "app": "liminal-town", "kind": "presets", "version": 1, "shots": […], "moods": […], "hiddenShots": ["<built-in id>", …], "shotEdits": { "<built-in id>": { "name"?, "mood"?, "move"? } }, "shotOrder": ["<shot id>", …] }`. The last three are optional, so older backups still restore.
- **Restore…** reads such a file and adds its shots, moods, hidden built-ins and changes to built-ins to the browser's. Where both have the same id, the file's wins. The file's shot order wins too, with shots only the browser has after it. Nothing the browser has is removed. A file that isn't a backup, or holds a bad name, a built-in mood or a shot with a built-in's id, is refused with a message and changes nothing.
- The Virtual Worlds site and `localhost` have separate browser storage, and so does each browser. Back up in one and Restore in the other to bring shots across. The backup is also the safety copy if browser data is cleared.

**Mood file** `presets/moods/<id>.json`:

```json
{ "id": "sodium-night", "name": "Sodium night", "builtin": true,
  "values": { "fog": 0.045, "fogColor": "#2d2620", "lamp": 1, "rain": 0 } }
```

A mood may set any schema key except `res`, `fov`, `camMove`, `camAmt`, `camCycles`, `loop`, `fps`, `animStep` and `out`. When applied, it sets only the keys it lists. The built-in moods and their values are in `DESIGN.md` §4.4.

**Settings snapshot** (copy/paste, export metadata): `{ "app": "liminal-town", "version": 1, "settings": {…all keys…}, "camera": { "p":[…], "yaw":…, "pitch":…, "fov":… } }`.

### 6.12 Saving and export

**Downloads.** Everything the app saves is a normal browser download, so it lands in the owner's Downloads folder (§13, D18). There's no folder to choose and no permission to give. The same code runs on the site and under `npm run dev`, in Safari, Chrome and Edge, and there's no server.

```
Downloads/
├─ <YYYY-MM-DD_HHmmss>_<shot-or-view>_<mood>.png                 a still, its settings stored inside
├─ <YYYY-MM-DD_HHmmss>_<shot>_<mood>_<L>s_<fps>fps_<W>x<H>.zip   a loop: double-click it for the folder
│     └─ <same name>/frame_00000.png …, render.json, README.txt
└─ liminal-town-presets_<YYYY-MM-DD>.json                         a backup of the owner's shots and moods
```

- **Save still:** renders the current frame, upscales it (integer nearest) on an offscreen canvas, encodes a PNG in the browser, stores the settings snapshot inside the PNG (an `iTXt` chunk with the keyword `liminal-town`, which image apps ignore), and downloads it. One file, so the picture and its settings can't get separated. If the name is taken in Downloads, the browser adds a number itself.
- **Export loop** (step 1.10): pauses the preview, then renders frames `0…N−1` at `t01 = i/N` and adds each PNG to one `.zip` (stored, not compressed: PNGs are already compressed, and it keeps the export fast). A half-second `<L>` is written with a dash, so 2.5 s becomes `2-5s`. At the end it adds `render.json` (snapshot, N, fps, size, app version, start and end time) and `README.txt` (the Resolve import steps from §3.1), then downloads the zip. It shows progress and a Cancel button. Cancel downloads nothing. Step 1.10 measures how big a 6 s 4K loop gets and checks that Safari and Chrome both handle it.
- The UI shows the downloaded file's name when it's done.

**Save functions** (`src/engine/io.ts`, all async, all errors thrown with a plain message):

| Function | Effect |
|---|---|
| `BUILTIN_SHOTS` · `BUILTIN_MOODS` | the built-ins, bundled from the project's `presets/` |
| `getShots()` · `putShots(shots)` | read / replace the owner's own shots (§6.11). A shot with a built-in's id is refused |
| `getHiddenShots()` · `putHiddenShots(ids)` | read / replace the list of hidden built-in shots (§6.9) |
| `getShotEdits()` · `putShotEdits(edits)` | read / replace the owner's new names and default moods for built-in shots, by id (step 5.1) |
| `getShotOrder()` · `putShotOrder(ids)` | read / replace the order shots are listed in. Shots it doesn't name follow, as shipped, then as saved (step 5.1) |
| `putShotList({ shots?, edits?, order? })` | changes any of the three together, so a delete or a reset is never half done |
| `onPresetsChange(listener)` | called after any change to the owner's shots or moods, so the UI can redraw |
| `getMoods()` · `putMood(mood)` · `deleteMood(id)` | list (built-in + own) / write / delete one of the owner's moods (built-ins are protected) |
| `backUpPresets(date)` · `restorePresets(file)` | download the owner's shots and moods as one file / add a backup's to the browser's (§6.11) |
| `saveStill(name, png, snapshot)` · `readStillSettings(png)` | download the still with its settings inside, return `{ fileName }` / read them back |
| `beginLoop(name, info)` · `addFrame(id, i, png)` · `endLoop(id, { cancelled, finished })` | (step 1.10) start the loop's zip (`info`: snapshot, N, fps, seconds, size, start time) / add frame `i`, in order / add `render.json` and `README.txt` and download it, or drop it if cancelled. `export.ts` passes the start and end times, since nothing else in the engine reads the clock |

Names are limited to `[a-z0-9-_]`. Anything with `..`, a slash or other characters is refused (`src/engine/names.ts`). The app writes nothing on the computer except these downloads.

### 6.13 World building

- **Kit builders** (pure functions that return meshes): `box` (x and z centre, y bottom, per-face materials, auto-subdivided to a 1.6 m max edge, UVs in metres), `ground`, `quad`, `windows` (batched), `gable`, `cyl`, `tree`, `wires` (catenary line segments with a sag attribute), `fence`.
- **Static batching:** after a zone is built, meshes that never animate are merged per material (`BufferGeometryUtils.mergeGeometries`). Swaying foliage, wires, see-through glass and particles stay separate. Merging is by material and by 64 m square of ground, so parts out of view are still skipped. A tree's cards merge into one mesh per tree, keeping their height above the tree's own origin, which is what the wind bends them by. Glowing surfaces keep their own material, so they merge only with themselves. Target: **under 400 draw calls** from any shot.
- **Fog reach** (step 5.2, D56): each frame, every solid outdoor mesh and line lying wholly beyond **260 m** of the camera is left out (`engine/reach.ts`). Even the thinnest fog the slider allows leaves under 1/17,000 of its colour there, and from 250 m the fog fades things into the far land the sky paints anyway (§6.6). Interiors and glass are kept, since they get thinner fog. Left-out things move to a layer the town's camera doesn't draw; the debug map's camera turns that layer on.
- **Zones:** each file exports `build(ctx)`, where `ctx` provides the seeded RNG, kit, props, decals, the light registry, dry-volume registration and shot defaults. A zone stays inside its bounds (§9) except for roads and terrain owned by `layout.ts`.
- **Terrain:** flat at y = 0 inside the town. Outside zone bounds and roads there are gentle hills (low-frequency noise, under 6 m), flattened near roads and zones. A ground fill plane extends to ±1000 m.
- **Clutter and decals:** placed by seeded scatter rules per zone and scaled by `clutter`. Decals sit at least 0.015 m above their surface, a layer offset by type, so they never z-fight.
- **Holiday layer** (steps 6.1 and 6.2): seeded rules per area in `world/holiday/`, each piece with a rank. Rank 0 always shows while the holiday is on; the rest show once `clutter` reaches their rank. Rebuilt when `holiday` or `clutter` moves, like the clutter layer, as a handful of meshes per area, and the tree at the kerb. The three rooms (step 6.2) have rules of their own; anything indoors uses room materials, so no snow settles on it, and its bulbs never fade. Bulbs glow but are never lights. With `holiday` off nothing is made.

### 6.14 Model assets

- Loaders: GLB/glTF (preferred), OBJ (+MTL) and FBX from `three/addons`.
- Discovery: `src/world/assets/manifest.ts` maps an id to `{ pack: 'kenney/car-kit', file: 'sedan', fallback: 'proceduralSedan', grade?, scale?, palette? }`. The loader searches `assets/models/<pack>/**` for `<file>.glb`, then `.gltf`, then `.obj`, then `.fbx`, so the owner can unzip packs as-is.
- **PSX conversion on load:** replace every material with a PSX material (base colour map and factor, vertex colours if present). Set nearest filtering with no mipmaps. Downscale textures larger than 128 px to 128 px, **unless** `palette: true` (Kenney colour-map palettes keep their size). Apply the pack's **grade** (saturation, value, tint) so bright toy colours match the town (`DESIGN.md` §7). Split triangles with edges over 1.5 m so vertex lighting works. Apply scale so models match real-world size (`DESIGN.md` §6).
- **On the site:** only files in git reach GitHub Pages. A pack's used files must be committed for them to show online. The build bundles only the files the manifest uses. **Only used files are kept** in `assets/models/`, with each pack's `License.txt` and any texture a model points to; the rest of a pack is deleted once its models are chosen (D72).
- **Missing model:** use the procedural fallback and log one warning that names the expected folder. The app never fails because of a missing pack.
- **The person** (step 7.5): his files are in `src/world/assets/people-files.ts`, and `people.ts` poses the pack's skeleton once and bakes it to one flat-shaded mesh per man and pose. Each corner also carries how far it goes with a full breath and with his weight on either foot (`aBreath`, `aSwing`, `aSettle`), which the PSX shader blends by the place in the loop (`RESTING` in `psx.vert.glsl`, timed by `world/resting.ts`). The build publishes each file with only the animation it uses (3 MB down to 1.2 MB, `tools/keep-animation.ts`). The files in `assets/` are left as downloaded.
- `assets/ASSETS.md` is regenerated by `npm run assets:report`. It lists every model file actually used, its pack, source URL and licence (CC0).

---

## 7. User interface

The prototype's layout and style (see `DESIGN.md` §16): the viewport on the left, a 330 px control rail on the right, and a transport bar under the viewport.

- **Rail sections:** Shots (area dropdown, the open shot's strip, a thumbnail grid, Save this view, Copy settings), Atmosphere, Weather, Lights, Detail, PSX look, Camera, Loop & export (including the Saving row: where files go, and Back up / Restore… for shots and moods), Paste settings.
- **Expand all** and **Collapse all**, under the title, open or fold every section at once.
- **Transport:** Play/Pause, a scrubber over the loop, a time readout, Frame guide (Off, 9:16, 4:5, 1:1, 4:3: faint lines over the preview only, never saved, not a setting), Save still, Export loop, Cancel.
- **Keys:** H hides the panels (by putting the `hide-ui` class on `<body>`, which also hides the site's "Worlds" link), P plays or pauses, and so does Space except in walk mode, where it jumps (§6.9), M opens and closes the town map (§6.9), V walks or flies (§6.9), F toggles the performance HUD (fps, draw calls, triangles, lights in use).
- **Mood save:** "Save as mood…" asks for a name inside the page (no browser `prompt`) and saves it as described in §6.11.
- Messages show as toasts. Saving errors (a bad name, a damaged backup file) show a plain message, never a silent failure.

---

## 8. Performance targets

| Target | Value |
|---|---|
| Preview | 60 fps at 480×270 on an integrated-GPU laptop, for any built-in shot |
| Draw calls | under 400 from any shot after batching |
| Triangles in view | under 400k |
| Loop export at 4K | at least 4 frames per second end to end |
| Startup to first frame | under 4 s with all packs present |

`npm run perf` measures every target with the machine's own graphics card (not the software WebGL the other browser tests use) and writes `tests/artifacts/perf.md`: every built-in shot's frame rate, time per frame, draw calls and triangles, a camera flown over the whole map, 4K export speed and startup (step 5.2).

---

## 9. Town layout (world map)

Units are metres. **+x is east, −z is north**, y is up. Main Street runs along z = 0. These are planning bounds; zones fill them as described in `DESIGN.md` §14.

```
                               N  (−z)
 z −700 ~~~~~~~~~~~~~~~~~~~~~~~~~ LAKE ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ (mountain silhouettes beyond)
 z −270 ··· forest ··· [ LAKESIDE OVERLOOK  x −40…120 ] ··· forest ···
                              │ Lake Rd (winds north from Elm St)
 z −200 ··· forest ··········│··························· forest ·······
 z −150     [ APARTMENTS ]    │ [        PARK        ]      ·· trail into forest
            x −110…−45        │  x −20…80, z −150…−50
 z  −60 [ MOTEL ]             │
        x −230…−180           │          [ DOWNTOWN x −90…90, z −40…40 ]     [ SUBURBS x 95…260, z −60…120 ]
 z    0 ═══ Route 9 ══════════╪═══════════════ Main St ═════════════════════════════════════╗══ Main St ═══▶ fog
          [ GAS STATION ]     │ Elm St (x = −36)                                             ║ Maple Ct
 z  +45   x −170…−130         │   [ SCHOOL  x −32…50, z 45…130 ]                             ║ (cul-de-sac ends z≈110)
 z +150 ··· forest ··········│··························· forest ·······································
                               S  (+z)
```

| Zone id | Bounds (x; z) | Contents (summary) | Interior |
|---|---|---|---|
| `downtown` | −90…90; −40…40 | The prototype block, extended: shops, laundromat, alley, vacant lot, warehouse, bus shelter, cross street with signal | Diner (exists) |
| `gas-station` | −170…−130; 4…45 | Canopy with fluorescent tubes, pumps, small store, payphone, ice machine, price sign without brands | Store |
| `motel` | −230…−180; −60…−7 | One-storey L-shaped row of numbered doors, office, VACANCY neon, ice/vending alcove, parking | Motel room |
| `apartments` | −110…−45; −150…−60 | Four 5-storey slab blocks around a courtyard, playground, garages, parked cars | Apartment (4th floor, desk with CRT) |
| `park` | −20…80; −150…−50 | Pond (water), gazebo, globe lamps, benches, paths, trail head | — |
| `suburbs` | 95…260; −60…120 | Houses on both sides of Main St, Maple Ct cul-de-sac, porches, fences, hoops | — |
| `school` | −32…50; 45…130 | Two-storey brick school, parking lot, flagpole, sports field, bleachers, bus shelter on Elm | Hallway, lobby and one classroom |
| `forest` | everything else within ±450 | Pines, fallen logs, trail (park trail head → lakeside, D53), power-line cut along z −192 | — |
| `lakeside` | −40…120; −330…−230 | Overlook pad with low concrete wall, old car, pines, lake to z −700 | — |

Roads (owned by `layout.ts`): **Main St / Route 9** (z = 0, x −450…450, 8 m wide, sidewalks only in town), **Elm St** (x = −36, z −200…150), **Lake Rd** (from Elm at z −200, winding north-east to the overlook), **Maple Ct** (x = 170, z 0…110, with a turning circle). The water tower stands at about (−60, −180), above the trees. The radio mast is a silhouette far to the east.

---

## 10. Model packs to download (all CC0)

All of these are CC0: free for any use, with no attribution required. Download each one, **unzip it as-is** into the folder shown, and the importer will find the files. None of them is required. Without them, procedural fallbacks are used.

| Priority | Pack | Download | Put it in | Used for |
|---|---|---|---|---|
| 1 | Kenney — Car Kit | https://kenney.nl/assets/car-kit | `assets/models/kenney/car-kit/` | Parked cars, vans, trucks |
| 1 | Kenney — Furniture Kit | https://kenney.nl/assets/furniture-kit | `assets/models/kenney/furniture-kit/` | Motel and apartment interiors (bed, desk, chairs, lamps, TV) |
| 1 | Kenney — Nature Kit | https://kenney.nl/assets/nature-kit | `assets/models/kenney/nature-kit/` | Rocks, logs, bushes, extra trees |
| 2 | Kenney — City Kit (Roads) | https://kenney.nl/assets/city-kit-roads | `assets/models/kenney/city-kit-roads/` | Road signs, barriers, construction props, lights |
| 2 | Kenney — City Kit (Suburban) | https://kenney.nl/assets/city-kit-suburban | `assets/models/kenney/city-kit-suburban/` | House variety, fences, driveways |
| 2 | Kenney — City Kit (Commercial) | https://kenney.nl/assets/city-kit-commercial | `assets/models/kenney/city-kit-commercial/` | Awnings, building parts, signs (text removed or replaced) |
| 2 | Kenney — Retro Urban Kit | https://kenney.nl/assets/retro-urban-kit | `assets/models/kenney/retro-urban-kit/` | Older-style buildings and street details |
| 3 | Quaternius — LowPoly Cars, Textured LowPoly Trees, LowPoly Modular Street | https://quaternius.com (also https://quaternius.itch.io) | `assets/models/quaternius/<pack-name>/` | Older car shapes, pine variety, street props |
| In use (PLAN 6.1, D62) | Kenney — Holiday Kit | https://kenney.nl/assets/holiday-kit | `assets/models/kenney/holiday-kit/` | The tree at the kerb and the bulbs on every string. The wreaths stay the town's own |
| In use (PLAN 7.5, D71) | Quaternius — Ultimate Modular Men (Feb 2022) | https://quaternius.com/packs/ultimatemodularcharacters.html | `assets/models/quaternius/Ultimate Modular Men- Feb 2022/` | The placed person. Only `Casual_Hoodie`, `Casual_2` (its trousers and shoes) and `Suit` are kept, with the licence |

Rules: only CC0 packs. Some Quaternius packs have a free tier plus a paid "Source" tier; use only the free CC0 downloads. Poly Pizza and Sketchfab models are **not** allowed unless they're individually marked CC0 and the owner approves. Most of Poly Pizza is CC-BY, which requires credit.

---

## 11. Testing

| Kind | Tool | What |
|---|---|---|
| Typecheck | `tsc --noEmit` | strict, zero errors |
| Unit | Vitest | loop maths, periodic noise (value at 0 equals value at 1), seeded RNG, light selection, parameter schema and mood validation, layout validation (no overlapping zones, roads connected), path sanitising, tessellation, scatter determinism |
| Browser | Playwright + Chromium (headless, flags `--use-angle=swiftshader --enable-unsafe-swiftshader`) | app boots with **zero** console errors; each built-in shot renders; **seam test** (frame at `t01=0` equals `t01=1`, and the midpoint differs); **determinism** (the same frame twice is identical); **dry test** (an interior wall looks identical with rain on and off); export writes the expected files and sizes. Exports are caught as downloads (Playwright's download events) and the files are opened by independent PNG and zip readers in `tests/files.ts`; a Safari test refuses the screen-pixel size watcher |
| Parity (kept as a guard) | Playwright | the new app and `reference/prototype.html` render the same shots within a mean absolute difference of ≤ 3/255 per channel |
| Performance | Playwright + Chromium drawing with the machine's own graphics card (`npm run perf`, not part of `npm run check`) | the SPEC §8 targets, written up in `tests/artifacts/perf.md` (step 5.2) |
| Visual review | Playwright → `tests/artifacts/*.png` | contact sheets for each area. Claude looks at them before asking the owner to check. |

Commands: `npm run typecheck`, `npm test`, `npm run e2e`, `npm run check` (all three), `npm run shots` (writes contact sheets to `tests/artifacts/`).

---

## 12. Acceptance criteria for v1

1. All nine areas exist, connected by roads, and each has at least 3 built-in shots that match its brief in `DESIGN.md` §14.
2. Every built-in mood looks right in every area. Nothing becomes pure black or blown-out white unless intended.
3. 4K loop export of any shot with any weather passes the seam test and imports into Resolve as one clip that loops invisibly (checked by the owner).
4. The app runs with zero model packs installed and looks better with them installed.
5. `npm run check` passes, and the performance targets in §8 are met on the owner's machine.
6. The app opens from the Virtual Worlds map on GitHub Pages, and saves stills and loops as downloads there as well as locally (Safari, Chrome and Edge).

---

## 13. Decision log

| # | Decision | Reason |
|---|---|---|
| D1 | Browser app with three.js, not Blender, Unreal or Unity | The owner wants no 3D software. The prototype proved the look in a browser. |
| D2 | ~~Runs locally through Vite's dev server; not hosted~~ Replaced by D15 | It could write exports and presets straight to disk. |
| D3 | Procedural geometry and textures first; CC0 models as optional upgrades | Consistent look, nothing to download to get started, and nothing breaks if a pack is missing. |
| D4 | Per-vertex lighting with nearest-N light selection | Authentic PS1 light pools, cheap, and works with many lights in the town. |
| D5 | Everything driven by `t01` with integer cycles | Guarantees seamless loops, checked by an automatic test. |
| D6 | Export PNG sequences already upscaled with whole-number nearest neighbour | Crisp pixels with no resampling in Resolve or YouTube. |
| D7 | Default export 4K, 16:9, 24 fps | YouTube standard size, and the higher-res source survives YouTube's re-encode better. |
| D8 | Plain DOM UI generated from one parameter schema | One list feeds the UI, presets, validation and metadata. |
| D9 | CC0-only assets | "No strings attached" requirement. |
| D10 | Added `@types/three` and `@types/node` as developer-only packages (owner approved) | three.js and Node don't include the type descriptions that strict TypeScript needs. These packages never become part of the running app. |
| D11 | The loop-export endpoints (`begin`, `frame`, `end`) are built in step 1.10, not 0.2 (owner's choice). Since D18 they're the `beginLoop`, `addFrame` and `endLoop` functions | PLAN listed them in both steps. Their tests and the Export button are in 1.10. |
| D12 | ~~A still's settings travel in a header of the same request as its PNG~~ Replaced by D16: one `saveStill` call writes both (owner approved). Since D18 the settings are stored inside the PNG | The picture and its settings can't get separated or mixed up. |
| D13 | Half-second loop lengths use a dash in folder names, e.g. `2-5s` (owner's choice) | Keeps the strict `[a-z0-9-_]` naming rule. `render.json` keeps the exact number. |
| D14 | Phase 1 copies the prototype where it and DESIGN disagree on four wall details: stucco grime hangs down (DESIGN: rises), siding planks are 0.3 m (0.2 m), green-grey stucco is `#768074` (`#76806f`) and beige siding is `#969280` (`#96927f`). The owner chose the prototype's version for all four at M1, so the app stays as built, and DESIGN §7's table is changed to match (`tests/artifacts/walls-d14.png` was the side-by-side) (owner's choice) | Step 1.7 checks that the new town matches the prototype. |
| D15 | Runs on GitHub Pages as the `worlds/liminal-town/` folder of the Virtual Worlds site, built and published by a GitHub Actions workflow. `npm run dev` stays for local work. Replaces D2 (owner's choice) | The owner keeps every world on one site in one repo. The workflow means no built files are committed. §4.1 |
| D16 | ~~Saving goes into a folder the owner picks with the browser's folder picker, on the site and locally. The dev-server file bridge from step 0.2 is removed~~ Replaced by D18, except that the file bridge stays removed (owner's choice) | GitHub Pages has no server. One way of saving means what's tested locally is exactly what runs online. Chrome and Edge, which have the picker, were already the target browsers. §6.12 |
| D17 | Built-in shots and moods are bundled into the app. The owner's own are kept in the browser ~~and copied to the save folder's `presets/`, and the folder's copy wins~~; since D18 a backup file carries them (owner's choice) | The site and `localhost` have separate browser storage. The folder keeps them in step, and it's the backup. §6.11 |
| D18 | Saving is plain browser downloads into Downloads: a still is one PNG with its settings stored inside, a loop is one `.zip`, and the owner's shots and moods are backed up and restored as one `.json`. No folder picker. Safari joins Chrome and Edge as a target browser. Replaces D16 (owner's choice, step 1.4 review) | The owner downloads, posts and deletes, and keeps no render folder. Chrome won't let a site pick Downloads itself, and Safari has no folder picker, which the owner uses. Downloads work the same everywhere. §6.11, §6.12 |
| D19 | Every built-in mood sets `signs`: the prototype's values (1, and 0.8 for Mercury vapor) where DESIGN §4.4 lists none, plus Overcast's 0.3 and White fog's 0.5 from DESIGN (step 1.9, owner approved) | A mood sets only the settings it lists, so without this, choosing Sodium night after Overcast day would keep the signs at 0.3. |
| D20 | Map details §9 leaves open: Lake Rd leaves Elm St's south end heading north, then curves east to end at the overlook (40, −306). Maple Ct ends in a turning circle of radius 12 m at (170, 98). Street-name signs stand at the three junctions, plus a ROUTE 9 sign where Main St leaves downtown. Bare ground stays at the prototype's −0.06 m (step 2.2, owner approved) | §9 names the roads and areas but not every curve and corner. |
| D21 | "Sidewalks in town" means Main St from downtown's west edge (x −89.5, where it becomes Route 9) to the end of the suburbs (x 260.5), and both sides of Elm St from the apartments to the school (z −151 to 133). Route 9, Lake Rd and Maple Ct's stem have none; the turning circle has one (step 2.2, owner approved) | Out of town the road runs straight into grass and pines, as in the references. |
| D22 | An area "touches a road" when its edge is within 12 m of the road's paved edge (step 2.2, owner approved) | §9 draws the park 12 m back from Elm St. Every other area's edge is on the road or its sidewalk. |
| D23 | The prototype's random tree lines and sidewalks that ran past downtown's bounds are trimmed to them, and any tree-line tree standing in Elm St is left out. The forest takes over outside. Downtown still matches the prototype to within 0.02/255 (step 2.2, owner approved) | Downtown now has neighbours, and those trees stood where the roads and other areas are. |
| D24 | An empty area's placeholder is a flat grey pad over the whole plot, just above the ground, plus a name board on two posts facing its road, rather than a raised slab. The lake basin (x ≈ −330 to 430, z −334 to −700) is kept clear of hills and trees, with a flat dark water stand-in until step 3.3 (step 2.2, owner approved) | A raised slab would stand above the sidewalks that cross some plots. |
| D25 | Land and forest are cut into 128 m squares, not §6.13's 64 m, and each square's pines merge into one mesh that still sways from each tree's own foot. The forest thickens within 40 m of the town and roads (step 2.2, owner approved) | With 64 m squares, the view from high over the forest took 483 draw calls, over the 400 limit. With 128 m it takes 325. The thicker edge makes the town fade into a wall of pines (DESIGN §1). |
| D26 | A pack's folder is found with or without its maker's name in front: `assets/models/kenney/car-kit/` and `assets/models/kenney/kenney_car-kit/` both work (step 2.3) | That's how Kenney's zips unpack, and the owner unzips packs as they are (§10). |
| D27 | The build finds the model files with a small plugin (`tools/models-plugin.ts`) and copies only the files the manifest uses into the built app, at the same `assets/models/...` paths. The manifest gives each model its real size in metres (`scale: { width, height, length }`) and where it's used (`placement: 'outdoor' \| 'interior'`) (step 2.3) | A browser can't list folders, and copying every pack would put about 74 MB on the site for 16 files (872 kB). Sizes in metres say what a model should be; a bare scale factor doesn't. |
| D28 | Grades tuned per pack, as DESIGN §7 allows: Nature Kit saturation ×0.4, value ×0.5, and its pine and bush leaves ×0.5, ×0.28 with tint `#c8e6b4`, which brings Kenney's teal to about the pine needles' `#1e2a20`. Furniture Kit ×0.5, ×0.7. Car Kit keeps DESIGN's ×0.6, ×0.85, and each car's body is repainted flat in a DESIGN §4.3 car paint (saloon `#7a3438`, SUV `#5a6a5c`, van `#3e4a56`, pickup `#6a6650`): the body is the strong palette colour covering the most of the car. The bed's cover and sheets are `#3e4a56` and `#928a78`, both already in DESIGN §4.3, since DESIGN names no bedding colour (owner asked for both repaints). Cars are stretched to DESIGN §6's sizes (a saloon 4.3 × 1.8 × 1.45 m), which makes Kenney's chunky cars longer and lower (step 2.3, owner approved) | With DESIGN's default grade, rocks came out near-white, bark orange and pines teal (`tests/artifacts/models-before-tuning.png`). |
| D29 | A "Model check" area far south of the town (z ≈ 700, hidden by fog) shows every imported model beside its procedural stand-in, with three built-in shots under "Model check". The downtown parked car is swapped to the manifest only after the owner approves the look there (owner's choice, step 2.3) | The owner wants to see the models fit the town before any are used in it. Step 2.4's prop gallery can grow from this area. |
| D30 | The "no packs" browser test runs a second app server that reads an empty folder in place of `assets/models/` (`LIMINAL_MODELS_DIR`), instead of renaming the owner's folder (step 2.3) | Same check as PLAN's "temporarily renamed", but a test that stops halfway can never leave the owner's packs renamed. |
| D31 | The town's own pines, log and stump are preferred to Kenney's. Kenney's log and stump leave the manifest (the procedural ones stay, as props for step 2.4). Kenney's pine and bush stay, to be mixed in among the procedural ones for variety where an area suits it, as in the model check's "Mixed grove", whose balance of 2 in 7 pines and 3 in 6 bushes is fine for now (owner's choice, step 2.3) | The procedural trees match the forest. A few solid Kenney pines and leafy bushes among the cut-out cards add variety without changing the look. |
| D32 | Downtown's parked car is the imported saloon, with the prototype's boxes as its stand-in. The parity test now draws downtown with every model's stand-in, as if no packs were downloaded, which is still exactly the prototype town. The goldens stay (owner approved the swap, step 2.3) | Keeps the parity check meaningful without retiring the prototype's pictures. The imported car is judged by eye in `tests/artifacts/downtown-car.png`. |
| D33 | Props are built from a catalogue (`src/world/props/catalog.ts`): each has a name, a real size in metres that nothing it builds goes past, how it stands (ground, table or wall at a usual height), its lights, and the manifest model used in its place when the pack is downloaded. Areas place them through `ctx.props.place(id, { x, z, turn, seed })`, which also switches on their lights (step 2.4) | One way to place a lit or unlit prop, so a lamp's pool and its glowing head always come together, and areas can space props by their sizes. |
| D34 | The "Prop gallery" stands east of the Model check on the same far-south line (x ≈ 300–640, z ≈ 700), in 13 bays, each with a built-in shot under "Prop gallery". It's lit by steady fluorescent tubes (DESIGN §4.2) on a gantry just behind each shot's camera, so the light is neutral and the fixture stays out of the picture. The water tower is shot from 15 m up and 20 m off, with a second row of tubes at 20 m, because from the ground the night fog hides all 27 m of it. The Model check's room gets an outdoor skin over its back, sides and roof (step 2.4) | Rooms take a thinner fog (DESIGN §12), so an open-fronted room showed through the fog from 80 m away as a dark floating slab. Side by side, the two areas' rooms are never in each other's shots. |
| D35 | Traffic cones are orange (owner, step 2.4 check), in a faded `#c46230`: halfway between the hydrant red `#8a2a24` and the sodium lamp colour `#ff9a3c`, since DESIGN §4 has no orange paint. | The owner asked for orange without naming a shade; mixing two palette colours keeps it in the town's range. |
| D36 | Everything step 2.5 adds to downtown follows the Clutter slider, DESIGN §14's additions (bus shelter, phone booth, storm drains, fire escape, cart in the alley) included. At 0 nothing is added and downtown is exactly the approved prototype, so the parity test draws at Clutter 0. DESIGN §14's additions are all in by 0.15, and the scattered detail fills in toward 1 (owner's choice, step 2.5) | One slider gives a before-and-after against the prototype, and the parity test keeps guarding the original look. |
| D37 | The clutter layer is rebuilt whenever the slider moves, with its lights (the phone booth's) taken away and added again, and it merges into one mesh per material per area instead of §6.13's 64 m squares. Turning the slider up only ever adds pieces. Puddles spread with "Wet streets" (their texture stores depth, which the alpha test reads) and are hidden when it's dry. Wall decals stand 0.02 m off their wall, and flat decals lie 0.015 m above what they're on (on roads, above the painted lines), never overlapping one another on the same surface (step 2.5) | With 64 m squares, the high view over the forest went to 407 draw calls, over the 400 limit; merged per area, clutter adds about 28. Rebuilding keeps the slider continuous without any shader change. |
| D38 | Ground mist is added to the distance fog along the line from the camera to each point, as `1 − exp(−mist × 0.08 × distance × average share)`, where the share is how much of the mist's full thickness that line passes through (it thins as `exp(−height / mistHeight)`). Indoors it's scaled by the interior fog share. With `mist` 0 the code returns the old fog untouched. Every built-in mood now lists `mist`, `mistHeight` and `lift`, so switching moods never carries mist over. `sodium-night` keeps `lift` 0 instead of DESIGN §4.4's 0.02, because that mood is the prototype look and the golden images are drawn with it (step 3.1). **Open for the owner:** say if you'd rather it had 0.02 | Mist needs height, so it can't be a flat extra on the distance; integrating along the ray sinks low distant ground into white and leaves high views clear. The golden parity tests need the Sodium night look to stay exactly as drawn. |
| D39 | The far land is one piece of shader code (`horizon.glsl`) that the sky draws: the glow, two mountain ridges to the north, a treeline of pointed pine tops all round (its foot fading into low haze), the water tower at (−60, −180) and the radio mast at (720, −40). Only things as far off as the far land (from about 200 m, fully by 250 m) that the fog has all but taken (90 % to 99.5 %) fade into it instead of into flat fog, so the forest at the world's edge joins the treeline; anything nearer, buildings and trees alike, fades to plain fog and hides whatever is behind it, however thick the fog. The far land fades with the fog: all of it at fog 0.03, none by 0.085 (White fog), beacon included. The mast's red beacon (about 0.5 Hz, whole blinks per loop, on for the first half of each) is drawn by the sky alone. The tower and mast keep their true direction and size from wherever the camera stands; the tower fades out inside about 100 m, and nothing is built at its spot yet. Silhouettes are only a little darker than the fog (28 % at most) and stop at the horizon. The glow is strongest to the west in town and swings north over the last 150 m to the overlook. Every built-in mood now lists `horizonGlow` 0 (step 3.2; changed twice at the owner's checks) | At 180 m even the clearest mood's fog turns a real 27 m tower into fog colour, which matches the sky behind it, so a built tower can't be seen "above the trees"; a darker silhouette can. First fix: everything the fog had taken faded into the far land, so far pines melted into the treeline; but in thick fog that drew the mountains on buildings 30 m away (owner: "obviously not possible"). Rule now: fog never lets you see past anything in the way. Fog that hides a house 30 m off must hide the mountains too, which also means no far pines standing pale against them in White fog. In clearer moods a fogged-out pine nearer than 200 m is a little paler than the far land behind it; the haze at the treeline's foot keeps that small, and stops a road out of town showing the treeline as a dark slab. |
| D40 | Water is one shared material (`engine/water.ts`). Light falling on it stays per corner like every PSX surface, but what it mirrors is worked out per pixel, as the sky is: the sky's gradient, the glow and the far land seen from the water itself (so the mountains and treeline show in the lake), and each lamp's mirror image. The image is a small target that rays tilted by the ripples either catch or miss, which draws the long broken streak, dimmed by the fog between the water and the lamp. Near town things (trees, buildings) aren't mirrored. The ripple texture (`waterRipples`) stores slopes, not colour, and only bends these mirror rays; it isn't a lit normal map (DESIGN §3). Two layers, 3.2 m and 5.12 m, cross at a right angle and each scroll one whole tile per loop; wind roughens them. Rain rings: each 0.7 m spot of water gets a whole number of drops per loop (about one a second), drawn in 5 cm squares, fading out between 10 and 28 m from the camera. The lake is a 2 m grid inside its placeholder shore, cut into 128 m squares; ponds use 1 m. A "Water check" area on the far-south line (pond at −190, 712) has a globe lamp, bench and streetlight on its far shore, with three built-in shots, the third over the lake from the overlook's placeholder (step 3.3) | A lamp's reflection is only about 10 cm wide on the water, so per corner it fell between corners and never showed. Mirrored images aren't lighting: the sky's own picture is per pixel too. From further back than the edge, a lamp's image lands on the grass in front of the pond, so the pond's main view stands at the shore. |
| D41 | The four reference moods are DESIGN §4.4's values exactly. Since Purple haze sets `dither` and Warm window sets `interiorFlicker`, every built-in mood now lists both, at their defaults (0.8 and 0.4) where DESIGN gives none, as D19 did for `signs`. The comparison sheet (`tests/artifacts/moods-vs-refs.png`) shows each reference beside the closest views the town has: the areas the references show (apartments, car park, overlook, apartment room) come in Phase 4, so two of its views are made for the sheet only and aren't built-in shots (step 3.4) | A mood sets only what it lists, so without this, choosing Sodium night after Purple haze would keep the stronger dither, and after Warm window the diner's tube would never flicker. |
| D42 | Downtown is filled out to its bounds (step 4.1): shops at the four corners where Main St leaves it, back alleys behind both rows (with a passage between two shops), lock-up garages, workshops and a fenced yard behind the north row, a closed bank with no name on the south side of Main St (x 63–79), a hall without symbols facing Elm St behind the south row, and a car park after ref 3 off Elm St (x −84 to −46). The prototype's buildings are untouched, and its tree-line trees that stood on the new plots are left out. New lights: a Main St streetlight in front of the bank, one on Elm St in front of the hall, one over the car park, the hall's porch light and three bare bulbs over back doors. Back-alley and car-park detail is its own clutter layer with its own seed, so Main St's clutter is exactly as it was. The prototype's seven views still pass the parity test (step 4.1) | DESIGN §14 asks for the prototype layout as the anchor, so the new work goes only where the prototype had grass. Each new place has one hero light (DESIGN §5). |
| D43 | The laundromat is a room you can walk into (owner's choice, step 4.1). It replaces the prototype's painted shopfront with glass, painted-block walls, eight washers down the west wall, an island of twelve, eighteen stacked dryers, a folding table, chairs by the window, a change machine and an OPEN card that reads backwards from inside. Two ceiling lights (four fittings), the back one failing with `interiorFlicker`. Its tubes are stronger than the diner's (3.2 against 1.4) so the window still glows like the prototype's from across the street. The light it throws onto the sidewalk now follows the Interior slider rather than Signs. The prototype's `laundromat` texture stays in the texture set for the texture parity test but is no longer drawn | A real room seen at an angle shows walls and machines, which are darker than a painted glowing picture; the brighter tubes keep it the street's hero. |
| D44 | Downtown merges its still meshes in 128 m squares, not §6.13's 64 m, and step 4.1's back-alley clutter is built into downtown's clutter group rather than a group of its own (step 4.1) | Downtown straddles x = 0 and z = 0, so 64 m squares cut it into eight and each material was drawn up to eight times. With step 4.1's additions, the view high over the forest reached 432 draw calls, over SPEC §8's 400. Now it's 388. |
| D45 | The gas station (step 4.2) is built on the plot's whole width, and its bounds now start at z = 4, Route 9's southern edge, not 7: the lot's asphalt meets the road with no strip of grass between. It has a 12 × 8 m canopy over four pumps in two rows (the north row faces the road), a small flat-roofed store whose window is a lit picture like the prototype's shopfronts (a real room since step 7.8, D75), a numbers-only pole sign, an ice chest, a drinks machine, a payphone with its handset hanging, its back to the canopy, two streetlights on Route 9 and a chain-link fence along the back. Of the canopy's six tubes one is dead and one flickers with the Interior flicker slider; a steady extra wash under the roof makes it the bright island DESIGN §14 asks for. A lit white strip runs round the bottom of the canopy's fascia (the owner's choice) so that the canopy still reads through fog from down Route 9, where the lit ceiling is lost. Shot 3 looks west down Route 9 from east of the lot, with the canopy, price sign and a streetlight on the left and the road fading into fog: from beyond the lot the canopy's light never reached the frame. The roof's footprint is a dry volume. Clutter (bucket with squeegee, air post, cone, bins, cart, oil, cracks, puddles, leaves, litter, weeds) is its own layer with its own seed. | The old bounds left a 3 m strip between road and lot that would have been bare ground. Without the dry volume rain fell through the roof. |
| D46 | Every area's clutter is merged into one group (step 4.2), so a decal or prop material is drawn once for the whole town, not once per area | With the gas station's clutter as a second group, the view high over the forest went from 388 to 434 draw calls, over SPEC §8's 400. Seven more areas are still to come. |
| D47 | The placeholder markers (step 4.2) share one material: every area's name is drawn into one texture (`labelSheet`) and each board shows its own slice. They are also merged over the whole map rather than in 64 m squares, so the pads, posts and names are three draw calls in all. The lake is cut into 256 m squares, not D40's 128. The gas station's dead tube is plain dark metal, its parking lines use the pumps' yellow paint, and its sign's back is the town's dark metal, so none needs a material of its own | The view high over the forest drew 417 against SPEC §8's 400. Merging the names alone saved only one, because each board stood in a different 64 m square. With all of this it draws 392. From up high a dozen lake squares showed at once. A bigger square draws a little more water out of view (triangles there rose from 345k to 368k, inside the limit). |
| D48 | The motel (step 4.3) is an L of twelve rooms close to Route 9: rooms 1–6 up the west wing (fronts facing east), 7–12 along the north wing (facing south) with the ice and vending alcove between 10 and 11, the office at the west wing's south end, in line with the walk, and a lot that meets the road, so the plot's bounds now end at z = −4, Route 9's edge, not −7 (as D45 did for the gas station). Doors come in mirrored pairs, one porch lamp between each pair (one dead); rooms 4 and 9 have a lamp on behind their curtains. The pole sign (MOTEL lit from inside, VACANCY neon with its second A dead, flickering with the town's neon flicker) stands at (−205, −8), facing along the road. Room 1 is the room you can stand in: one double bed (the single bed, half as wide again) facing the window, nightstand and lamp, a dresser with a TV that flickers blue with Interior flicker (`flicker.tv`), a framed landscape, an air conditioner under the window, curtains drawn back, a suitcase and a shut bathroom door. The TV is the town's own, even with the Furniture Kit downloaded (`procedural` placement), because Kenney's TV has no screen that can glow. To keep SPEC §8's 400 draw calls, the motel merges as one piece, the roads in 128 m squares (as D25 does for land and forest), and downtown as one piece instead of D44's 128 m squares, which still cut it in four. The high view over the forest now draws 374 calls and 373k triangles. **Open for the owner:** twelve rooms rather than more, and the bounds change (step 4.3) | In Sodium night, fog hides most of anything 25 m away, so a bigger L put the sign 40 m from the room and nothing read together. With the motel, the high view drew 448 calls. |
| D49 | The apartment blocks (step 4.4): four 5-storey concrete slabs, 12 m deep, round a courtyard of 33 × 22 m, two of 45 m to the north and south and two of 15 m to the west and east, with a 3.5 m passage at each corner. Lock-up garages stand behind the north block and parking bays behind the south one; the two lanes, and the paths through the east passages, cross the 2 m verge between the plot and Elm St's sidewalk, the only things outside its bounds. Windows are centred 1.6 m above the floor, not DESIGN §6's 1.9 m, which with 2.8 m floors would put their tops above the ceiling; every third panel has a wide 1.8 m window. Lit windows here are warm lamplight or, now and then, TV blue (no fluorescent green). Each stairwell has an entrance canopy with one bulb (one dead). The courtyard's play area is asphalt, as old courtyards' were, because grass hid the lamp's pool at night. The 4th-floor apartment is in the south block behind panel 10's wide window, looking north: desk, CRT monitor (plain soft-blue screen), computer, keyboard, mug, books, radiator, curtains drawn back, a chair pushed away and a lamp on a cabinet, which is the room's one flicker (`flicker.bulb`, Interior flicker). The block stays one solid box round the room; from inside, its wall is seen from behind and isn't drawn, which leaves the window open. So the room can only be seen from inside its block, and the town draws it only then. To stay within SPEC §8 from the view high over the forest (432 calls and 426k triangles at first): the blocks merge as one piece; the whole area isn't drawn beyond 260 m, where even the thinnest fog the slider allows leaves less than a hundredth of a colour step and the far land painted behind shows the same; and a few materials are shared: two kinds of car (saloon and SUV) rather than four, concrete roofs and balcony fronts, dark metal stairwell doors, and no bulb over the garages. That view now draws 374 calls and 383k triangles, as it did before the apartments (plus their share of the clutter). The moods-vs-references sheet now shows refs 1 and 4 beside the apartment shots. **Suggested for step 5.2:** the same 260 m reach for every area. **Open for the owner:** the verge crossing, and the shared materials above (step 4.4) | In Cold snow's fog a block 35 m away is gone, so the courtyard is kept small. Carving the room out of the block would break the panel seams' line. Far away the area was costing 50k triangles and 25 draw calls for nothing visible. |
| D50 | The park (step 4.5): a two-lobed pond in the middle of the plot (a west lobe about 8 m across, so the hero across it stays clear of the fog, and a larger east lobe), with a timber footbridge over the 4 m waist between them. Edged asphalt paths ring the pond, with an entrance from Elm St, a second path from the plot's south-west corner, a spur to the gazebo on the east lawn and a winding path north through a grove of pines and broadleaves to a trail head on the plot's north edge, where step 4.8's trail will go on. Like the apartments' lanes (D49), the two entrances cross the verge to Elm St's sidewalk, the only things outside the plot. Eight globe lamps (three dead), the gazebo's one bare bulb, six benches (a lost red glove on the south-bank one), a drinking fountain, a notice board of squiggle notices (no PARK sign: DESIGN §9 doesn't list the word), two picnic tables, hedges along Elm St, reeds in the shallows (a new cut-out texture, swaying), and fallen leaves under the trees. The globe lamp is brighter for every use (range 10 m, strength 2, from 8 m and 1.1), so its pool shows on the ground; this changes the prop gallery's and the water check's lamp too. The broadleaves are merged into one swaying mesh and the grove's pines into another (each tree still bends from its own foot), the whole area merges as one piece, and it isn't drawn beyond 260 m, as the apartments (D49). Cracks on the park's asphalt use the asphalt crack colour. **Open for the owner:** the verge crossing, and the brighter globe lamp (step 4.5) | Fog takes most of anything 15 m away in White fog, so the shots are 9–14 m from what they show. Built one by one, the park's trees would have been 30-odd draw calls. |
| D51 | The suburbs (step 4.6): 21 one- and two-storey houses on lots of about 20 m, eight on Main St's north side, seven on its south side either side of Maple Ct's mouth, two on each side of Maple Ct's stem and one each side of the turning circle (the circle's south side is only 7 m from the plot's edge, so a fence and pines close it off). Houses are siding, warm stucco or brown brick under shingled gables (ridge across the front, or gable end to the street), with a porch step and hood, a garage beside most, a downpipe, and a chimney or TV aerial on some. Every lot has a concrete drive and walk, a mailbox on a post and a board-fenced back yard; eight have a picket, chain-link or hedge front. Pines fill the plot's edges behind the back fences. Lights: five cobra lamps on Main St alternating sides (none on Maple Ct's stem), one streetlight on the turning circle's south-east sidewalk beside the house with the TV (the hero; it stands there rather than at the circle's far south end because from anywhere the circle's houses could be seen, a lamp at the far end was too deep in fog for its pool to show), porch lamps on 7 houses (5 more dead), one TV window flickering blue with Interior flicker, and the hoop house's garage stuck half open with a bulb inside that follows the Interior slider and lights the drive under the door. The hoop house's rooms are never lit, so its garage is its yard's one light (DESIGN §5). Downtown's power line carries on along Main St's north sidewalk to x 255. On the circle, drives and walks run on under the curved sidewalk. The kid's bike and the sprinkler heads are built in the area rather than added to the props library, so the prop gallery stays as approved. Like the park, the suburbs merge as one piece and aren't drawn beyond 260 m (step 4.6). **Open for the owner:** the circle lamp's place, and 21 houses rather than more | DESIGN §14 lists the suburbs' things but not their layout. In Sodium night fog takes most of anything 25 m off, so the circle's houses are set only 4 m back from it. |
| D52 | The school (step 4.7): a two-storey red-brick wing (x −14…32, z 49…62) with an entrance bay, canopy and SCHOOL lintel facing south, and a taller brown-brick gym at its east end. In front: the walk, the flagpole (rope, no flag) on the grass beside the plaza, bike racks, and a 52 × 20 m lot of two rows of bays, entered from Elm St, with one old saloon at the far end. Beyond: a fenced field with a chalked pitch, two goals, three runs of bleachers along the north touchline and a blank scoreboard behind the east goal. The school's own lamps are mercury (DESIGN §4.2): two over the lot (one by the flagpole) and one behind the bleachers; Elm St's are sodium cobra lamps. The upstairs classroom behind the flagpole is the one left lit. The plot's west edge moves from x −28 to −32, Elm St's paved edge, so the bus shelter, Elm's lamps and the lot's way in stand on the sidewalk inside it, as D45 and D48 did for the gas station and the motel. The school is built into downtown's merged piece rather than one of its own, and its paving, walls and trims are cut coarser than §6.13's 1.6 m where pools of light don't fall (step 4.7) | §9 drew the plot 1 m back from the sidewalk, which would have left the bus shelter DESIGN §14 puts "on Elm" outside its own area. As a piece of its own, gated by distance like the suburbs, the school took the gas station's payphone shot, the motel room and the view high over the forest to 401–410 draw calls. Merged with downtown, most of its materials are drawn once for both: the view high over the forest is at 388 calls and 397k triangles, close to SPEC §8's limits. |
| D53 | The forest and trail (step 4.8): the trail is packed earth 1.5 m wide, laid over the hills, from the park's trail head (44, −150) north over the low ridge between the park and the lake to the lakeside plot's south edge at (64, −230), where step 4.9 can take it on to the overlook. On the ridge it crosses the **power-line cut**, a clearing 18 m wide along z = −192 from Elm St's east edge to the world's edge, with a rough two-rut earth track along it and scrub in it. Its wooden poles are the town's (8.8 m, 2.2 m crossarm, three wires) but stand **20 m apart, not 25**, with the sag scaled to match (0.72 m), because at 25 m even Sodium night's fog took the second pole and nothing marched. The first pole, on Elm St's verge, has a guy wire. The forest's **one light is an old mercury yard lamp** (DESIGN §4.2's mercury colour, the dusk-to-dawn kind farms and back lanes have) strapped to the pole at x 55 with its arm out over the crossing. The rotting bench (split planks on two stumps, one plank snapped, a back plank fallen) stands beside the trail on the cut's north side, in the lamp's pool with the pines close behind; the trail sign with its blank map (faded paper, ghost contours, no words) stands just past the trail head, facing the park. The forest's scattered pines are cleared from the trail (3 m either side of its middle) and the cut, with more pines lining both. The trail, its sign and bench, and the cut in four lengths are each merged as one piece and drawn only within **215 m**, not D49's 260 m: at the thinnest fog the slider allows, anything 210 m off changes a pixel by under half a level out of 255, and at 260 m the cut's end by Elm St was drawn, unseen, from the gas station's payphone shot, taking it to 412 calls; the forest's clutter (ferns as cut-out cards, a new texture; logs, stumps, rocks) is a clutter layer of its own, drawn with the trail, so it never reaches the view high over the forest. Two new textures (`fern`, `trailMap`) and the prototype's `dirt` colour for the earth. **Open for the owner:** the yard lamp being mercury, the poles 20 m apart, the trail ending at the lakeside plot's edge, and the shorter 215 m reach (step 4.8) | DESIGN §14 lists the forest's things but not where they go. A trail with no light at all was black in Sodium night, so the crossing's lamp is the hero light of all three shots. Merged with the town's clutter, the ferns and logs would have been drawn from everywhere, and the view high over the forest was already at 397k of SPEC §8's 400k triangles. |
| D54 | The lakeside overlook (step 4.9), after ref 2: Lake Rd ends at a wet pad 40 × 24 m (x 24–64, z −330 to −306), a hand (6 cm) proud of the road, paved in the town's old car-park asphalt with faded white parallel bays along the wall (a line 2.5 m out, a tick every 6 m). It was the sidewalks' concrete at first, but over a pad this size its 1.5 m joints read as square tiles, not paving; the owner chose asphalt with lines over plain asphalt and over concrete in 6 m slabs (step 4.9 review). DESIGN §14's "wet concrete pad" now reads "wet asphalt pad". It has a **low concrete wall** 0.85 m high along the plot's lake edge under a darker cap, and short returns down both ends. Beyond it, the grass runs 4 m to the water. The **old car** (the town's saloon, so the imported one when the Car Kit is there) is parked side on along the wall near the east end, under a sodium cobra lamp; a **second cobra lamp** stands on the verge where the road meets the pad, its head over the road's end. That's two lights, one hero per shot (DESIGN §5): the wall lamp for the car, the road-end lamp for the road, since at Sodium night's fog a single lamp left one shot or the other black. The **coin-operated viewer** (a painted head with a lens hood and two eyepieces on a yoke and post, built in the area rather than added to the props library, so the gallery stays as approved) stands at the wall; a litter bin and a **weathered notice board** (squiggle lines, a faint outline of the lake and hills, no words: DESIGN §9; one new texture, `notice`) stand by the road's end. A **steel guardrail** on posts runs along Lake Rd's lake side, 0.7 m off its edge, from where the road enters the plot to 3 m short of the pad. **Pines** fill the plot round it, thicker near the road and the pad, kept 3.8 m from the road so no branch hangs over it. The forest's **trail** (D53) goes on from the plot's south edge to the pad's south-east corner. Clutter is its own seed (4949): puddles, cracks, oil, litter and blown-in needles on the pad, weeds along the wall's foot, rocks among the pines; no stains on the wall, which at its low height read as noise. The overlook merges as one piece and isn't drawn beyond 260 m (D49). The **lone figure** (DESIGN §11) is one still, unlit near-black mesh in a long coat, standing at the wall looking out over the water, his back to the pad, about 16 m from the hero shot's camera. He's a new setting, **Lone figure** (Detail, Off / On, default Off), that no mood changes; each shot sets it when clicked (`figure: true` turns him on, otherwise off), and "Save this view" keeps it. The town never draws him within 15 m of the camera. No built-in shot turns him on. He's procedural: the Quaternius posed-characters pack (SPEC §10) isn't downloaded, so there is no manifest model for him yet. Every area is now built, so the last placeholder pad and name board (D24, D47) are gone and the lake is built on its own (`zones/lake.ts`). The owner approved the overlook (step 4.9 review), but the figure's look isn't good enough yet: it's to be reworked once the town is finished (PLAN 6.7). **Still open:** the two lamps, the car's red (the saloon's own paint, D28) rather than ref 2's pale car, and how the per-shot figure setting works (step 4.9) | DESIGN §14 lists the overlook's things but not where they go. Ref 2's framing puts the car near and to the right, the figure at the wall left of centre, both against the water. |
| D55 | The shot browser (step 5.1): built-in shots can be renamed, given a default mood and moved like the owner's own, with the changes kept in the browser beside the shipped records (never in them) and carried by the backup; Reset puts a built-in back. Each thumbnail shows its shot in that shot's default mood, or Sodium night when it has none, with every other setting at its default, and is drawn again only when the shot's view, figure, mood values or the town change. A saved view keeps the panel's mood as its default (owner's choice for the first two, step 5.1) | Built-ins are most of the shots, so leaving them fixed would make the new tools half useful. Pictures that follow the panel would redraw a whole area at every slider move and flicker while the owner works. §6.9, §6.11 |
| D56 | Performance (step 5.2): D49's 260 m reach now applies to everything outdoors, piece by piece and wherever it is, not only to whole areas: each frame, every solid outdoor mesh and line lying wholly beyond 260 m of the camera is left out (`engine/reach.ts`). Interiors and glass are kept (they get thinner fog), and the debug map still sees everything. With everything turned up (Clutter 1, rain, snow, wind, wet streets), the most any built-in shot draws went from 399 draw calls and 482k triangles to 308 and 293k. A camera flown over the whole map (32,856 views) found 5,596 views over SPEC §8's limits before and none after (354 calls, 328k triangles at most). On the owner's M2 Pro every built-in shot plays at 60 fps, costing 4.4 ms of a frame's 16.7 ms at most; 4K export runs at 17 frames per second; the site shows its first frame in 0.8 s (`tests/artifacts/perf.md`, `npm run perf`). With the wobble off the picture is unchanged but for rounding on the far land's edges (6 pixels at most on a real graphics card, 50 in the software WebGL the browser tests use). With it on, where far ground and pines painted the far treeline over themselves, their wobbling corners had moved its edges by up to a pixel; now the sky paints it, so those edge pixels move back, on the far treeline only and in a quarter of a percent of the picture at most (`tests/artifacts/reach-check.png`). The owner approved the step, that one-pixel move included (step 5.2 check) | Far things the fog had already taken were costing up to 40 % of the triangles and a quarter of the draw calls, for nothing anyone could see; with everything turned up, three built-in shots were over 400k triangles and one was a call short of 400. D49 suggested the same reach for everything in this step. |
| D57 | Documentation refresh (step 5.4): the README now covers the whole app (areas, moods, settings, saving, the Resolve round trip, backups, model packs, publishing, tests, speed). SPEC lost its leftovers from the picked-folder design (D16, replaced by D18): §1, §2.1, §11 and §12. A stray "add a row" line that split the decision table between D40 and D41 is moved to the end. DESIGN's "arrives in Phase 3" notes are updated. No behaviour changed (step 5.4) | The docs had drifted from what was built, and the owner uses them to start new chats. |
| D58 | Plan after v1 (2026-12-24, owner's request): Phase 6 is **holidays**, done first so Christmas videos can be made this week. A holiday is a new `holiday` setting (Off / Christmas) that is neither in moods nor in shots, kept in copied settings and export metadata, whose amount follows `clutter` (DESIGN §18). The old "Later" list and the owner's new ideas (camera moves like Neon Coast, a person who can be placed and saved per shot, first-person and third-person walking) are Phase 7, ordered simplest first. Walking views and animated characters move from out of scope (§2.3) to later (§2.2); collision is only for walk mode, never physics. The owner then chose (2026-12-24): Christmas only for now, other holidays after Phase 7 (PLAN Phase 8); a few anchor pieces show even at Clutter 0; coloured strings as well as warm white (about one in three, left to Claude: DESIGN §18); and the setting stays as set across shots and moods | The owner wants Christmas videos out this week, and the rest built in an order that keeps each step small. Tying holidays to Clutter keeps one slider in charge of how busy a shot is. |
| D59 | Christmas outdoors (step 6.1), where the plan met the town: (1) the motel's walkway has no rail, so its string hangs from the edge of the walkway's roof; (2) no string adds a real light, since none is a shot's hero; (3) the string an area shows first is its coloured one and the others are warm white, which makes about one in three; (4) in loops shorter than about 5 s the fading bulbs hold steady, since a slow fade doesn't fit; (5) Kenney's Holiday Kit is compared with the town's own pieces on its own sheet (`tests/artifacts/holiday-models.png`), not in the model-check area, and the app doesn't load it. A model joins the manifest only if the owner approves it | Keeps Holiday Off exactly the town as it was, and the app no slower to open. |
| D60 | The prototype's street tree outside the laundromat (−11, −5.6) is gone (2026-12-24, owner's request, during step 6.1). Every other tree keeps its place and turn. The panel gains Expand all and Collapse all | It stood in the middle of the sidewalk and hid the neon sign from the good angles. |
| D61 | Frame guides (2026-12-24, owner's idea and approval): faint lines over the preview for 9:16, 4:5, 1:1 and 4:3 crops, as PLAN step 6.1b, after 6.1 and before 6.2. They're a preview aid only: never in a saved picture, and not a setting, mood or shot value. The video itself stays 16:9 (§3); cropping happens in Resolve | Shots shared to social media are cropped, and the owner wants to line them up for it. |
| D62 | From Kenney's Holiday Kit the owner chose the tree and the lights (2026-12-24, from D59's sheet, now retired). The tree lies at the kerb on Maple Ct in place of the dried one, still green. One bulb is taken off the model's string and hung from the town's own hooks, so strings keep D59's colours, dead bulbs, slow fades and Holiday lights slider, none of which the model has. Wreaths, garlands and window trees stay the town's own. Without the pack, strings have square bulbs and the tree is a simple stand-in. Holiday models aren't in the model-check area, so Holiday Off still builds nothing | The owner likes how they look. |
| D63 | The three street trees left on Main St each stand in a pit: a 1.3 × 1.2 m square of bare soil inside a pale concrete edge, almost flush with the paving (`zones/tree-pits.ts`, 2026-12-24, owner's request, during step 6.1) | The trunks came straight out of the sidewalk, which looked odd. |
| D64 | Christmas indoors (step 6.2). Each room has rules of its own (`world/holiday/christmas-rooms.ts`), so the streets' pieces stay exactly as approved. At any Clutter: the diner's corner tree, the motel's tabletop tree and the apartment's window string. The desk's card comes in at Clutter 0.4, and the diner's snowflakes a window at a time at 0.3, 0.55 and 0.8. Where the plan met the rooms: (1) the motel's tree stands on the end of the dresser nearest the bed, since from the bed the TV hides the other end; (2) both trees are the town's own, in the wreaths' pine texture with Kenney's bulbs, rather than Kenney's smooth tree (still at the kerb); (3) the apartment's string is warm white, to go with its lamp, and the trees' bulbs are coloured; (4) no bulb indoors fades. That now includes 6.1's string inside the diner's window, which had fading bulbs and let snow settle on its wire: it's treated as part of the room, with the same bulbs in the same places. The apartment's pieces are drawn only from inside its block (D49). The owner approved the step, both trees included, and chose to add the optional mood from its picture (step 6.2 check): **Christmas Eve**, Cold snow with Snow night's darker sky and fog, full streetlights, more lit windows and gentler snow, every value taken from another built-in mood. Like any mood it leaves Holiday as set (D58) | DESIGN §12 gives each room one light that may flicker. A smooth tree beside the wreaths' rough pine would look like it came from another town. |
| D65 | Steps are tested by what they changed: type checks, unit tests and the matching browser tests. The full `npm run check` runs only at a milestone or when the owner asks (2026-12-24, owner's request; how is in CLAUDE.md, "How to work a step") | The full run takes about 25 minutes, 8 of them comparing every shot with and without merging, and it usually passes. Fixing the odd late find costs less than waiting every time. |
| D66 | Animation step (step 7.1): grain is held along with the motion, so held frames are exactly identical, as PLAN 7.1's test asks. The setting sits in Loop & export beside the frame rate, and neither moods nor shots change it. **Open for the owner:** whether grain should keep moving on every frame instead | Moving grain over held motion would look smoother than a real low frame rate. The step has to fit the loop's length and frame rate, so a mood that changed it could stop an export. |
| D67 | Camera moves (step 7.2): (1) at amount 1 handheld drift moves about 0.013 m and 0.2°, inside DESIGN §13's limit of 0.02 m and 0.3°, and the slider goes to 3 (about 0.04 m and 0.6°; Neon Coast's is about 7 cm); (2) every move starts from the still view, unlike Neon Coast's handheld, so the framed picture is the loop's first frame; (3) a shot that keeps no move opens with a still camera, like the lone figure rather than like a mood, which would carry over from the shot before; (4) a move near a wall is made smaller as a whole, keeping its shape; (5) with Animation step on, the camera is held along with everything else. **Decided by the owner (2026-12-24):** the slider goes to 3 past DESIGN's limit, and a shot without a kept move opens still (1 and 3). | A camera that moves without being asked would spoil a still shot. The limit is best judged by eye, so the slider reaches both. |
| D68 | Lightning (step 7.3): (1) its colour is Cold snow's moonlight, `#9aa8c0`, so it brings no new hue; (2) there's no bolt, only a lit sky, and the sky's clouds exist only while it flashes, so with Lightning 0 every picture is exactly as before; (3) it works in any mood, with or without rain; (4) it's a weather setting, so an own mood keeps it, and every built-in mood lists it at 0, so choosing one turns it off; (5) flashes start more than 1.2 s apart, the join included, so no second of video has more than three flickers (the usual safety limit for flashing pictures); (6) no thunder: the app makes no sound. The owner checked the step as built (2026-12-24), with this brightness and with no lightning in Rain, late | Fills in PLAN 7.3's sketch. The colour and the clouds follow DESIGN §4 and §17. |
| D69 | Town map (step 7.4), filling in PLAN's sketch: (1) it opens as a window over the whole app rather than over the preview alone, for room to click; (2) it zooms and pans, since downtown has a dozen shots within 180 m; (3) the check areas far to the south (Model check, Prop gallery, Water check) aren't on it, since they aren't part of the town; (4) landing on open ground keeps the way the camera was looking, and levels it; (5) a click on something too small to be a building, such as a car or a tree, lands a step beside it; (6) a click on the lake lands on its surface, looking out over the water. The owner checked these choices at the step's check (7.4) | A map is for getting about quickly, so every click should end somewhere usable. |
| D70 | The placed person (step 7.5) can be any distance from the camera. The old 15 m minimum is dropped. **Decided by the owner (2026-12-24).** | The owner does the placing, and moves the camera back if it doesn't look good. A third-person view (7.11) will bring him close anyway. |
| D71 | The placed person's look and rules (step 7.5): (1) a man in a hoodie and long trousers, in dim clothes, from Quaternius's Ultimate Modular Men, with the man in a suit from the same pack as a second choice; (2) he is lit by the town's lamps, fog and weather like everything else, no longer one flat dark colour; (3) no eyes, brows or mouth are painted, though up close the head keeps the shape of a nose and brow; (4) he's never on in a built-in shot, no mood changes him, and there's never more than one; (5) the lakeside overlook keeps a place for him at its wall for when he's turned on; (6) sitting looks for the front edge of whatever was clicked and refuses anything that isn't a seat's height; (7) the stand-in, used when the pack is missing, has one pose; (8) the pack's unused files are deleted, not committed. **Decided by the owner (2026-12-25):** 1 and 8. The owner checked the rest at the step's check (2026-12-25). | Dim clothes suit the town's palette, and since he can now be close to the camera, a flat black shape would look like a hole in the picture. |
| D72 | Unused pack files don't stay in the repo. The four Kenney packs were cut to the 15 models in use, their 2 textures and the licences (83 MB to 1 MB), as the character pack was in D71. To use another model from a pack, download the pack again from its address in §10. **Decided by the owner (2026-12-25).** | The owner doesn't want files committed that nothing needs. |
| D73 | The person at rest (step 7.5b): (1) **Resting** is a setting of its own, saved with the shot: Still, Breathing or Shifting his weight; (2) someone newly placed breathes; (3) views and settings saved before this step stay Still; (4) sitting, he only breathes; (5) both movements start from his plain pose, so a loop's first frame and its thumbnail are him exactly as placed; (6) a loop too short for an unhurried breath or shift makes the movement smaller, not faster; (7) the stand-in stays still. **Decided by the owner (2026-12-25):** 2, and that he only rests. The owner checked the rest at the step's check (2026-12-25). | A person who never moves at all reads as a cut-out in a town where everything else drifts and flickers. |
| D74 | Laundromat (step 7.7): the room already existed from step 4.1 (D43), so this step finishes it: (1) two more shots, making three from inside; (2) furnishings that are part of the room, not the Clutter layer, like the diner's booths (`zones/laundromat-things.ts`); (3) the two ceiling lights moved to opposite sides of the washer island, the back one reaching 12 m instead of 10; (4) the machines' faces sit 2 cm out from their cabinets instead of 1; (5) on the town map, the three shots' marks cover the building until you zoom in, so clicking the laundromat itself needs a zoom first. **Decided by the owner (2026-12-25):** ProRes export (7.6) is skipped for now and moved to the end of Phase 7, keeping its number. The owner checked the rest at the step's check (2026-12-25). | Both lights stood in line with the island, which left its west side black. A light per fitting would need more than the four indoor lights a view can have, once the diner's two are counted. At 1 cm the dryers' faces and cabinets fought over the same pixels. |
| D75 | Gas station store (step 7.8): (1) the room is built inside step 4.2's walls, 12.85 m wide and 7.5 m deep, with a partition shutting off a stock room at the east end that holds nothing; (2) four indoor lights, all a view can have: the front tubes, the failing back ones, one over the counter and the coolers' glow. Any other room's lights drop out while the camera is nearer the store; (3) goods are plain boxes sharing one texture of sixteen wordless designs, in the painted window's colours, faded; (4) the light on the walk follows the mood's interior colour, not a fixed white; (5) step 4.2's painted `storeWindow` texture is gone; (6) the ice chest and drinks machine moved from inside the walls to the walk. (7) seen from outside, the room takes more of the fog than the 22 % other rooms get (§6.3), up to 45 % (`roomFogShare`), and so does the person when he's in it. From inside nothing changes. **Decided by the owner (2026-12-25):** 7, after the window seemed to float in White fog with no building round it. The laundromat, the diner and the motel room kept 22 % at first (D76 changed that). | The canopy is the area's hero, and the window looks straight at it. One texture for all the goods keeps some 300 boxes to one draw call. Flying everywhere (§8) now draws 382 calls at most, up from 354 at step 5.2, so step 7.9's hallway should be drawn only from where it can be seen, as the apartment is (D49). |
| D76 | The laundromat, the diner and the motel's room 1 fade as the gas station's store does (D75): 22 % of the fog from inside, rising to 45 % within about 2 m of leaving the building (`world/room-fog.ts`). It applies to whatever indoor thing is added to the room, furniture, props and tubes included, and to the person and the Christmas pieces in it. Looking from one room into another, such as from the diner's booth to the laundromat, the far one fades. The apartment's room keeps 22 %, since it's only ever drawn from inside. **Decided by the owner (2026-12-25)** | In White fog their windows floated with no building round them, as the store's had. The approved pictures from the street change a little; the parity test still passes, and the most draw calls stay at 382. |
| D77 | Inside the school (step 7.9): (1) a corridor 45 m long and 3.4 m wide runs the length of the ground floor, with the lobby behind the front doors and one classroom, below the one lit upstairs. Every other door is shut, with nothing behind it; (2) the front doors are real glass, where step 4.7 painted dark panes, so the wing and the entrance bay are open behind them and "Empty lot and flagpole" now has a soft glow at the doors; (3) the school's other windows are still painted from outside, so the classroom and the corridor's end window show only from inside, as the apartment's does (D49); (4) it's a piece of its own, drawn only from inside or from south of the front doors (`canSeeHall`), and its lights are in the choice only then (`seenFrom`, §6.4); (5) four indoor lights, all a view can have: the lobby's tube, the failing one by the classroom, one far down the corridor, and the car park's mercury light through the classroom's windows. The other fittings are dead; (6) its rooms take up to 70% of the fog from outside, not 45%; (7) the floor is 2 cm above the front walk, which runs on under it; (8) no Christmas pieces inside. **Decided by the owner (2026-12-25):** the soft glow through glass doors, pools of light with dark between them, and the open classroom. The owner checked the rest at the step's check (2026-12-25), 6 and 8 included. | At 45% the doorway hung in White fog across the car park with no school round it. Without 4, the hallway's lights could have put out the laundromat's or the diner's, seen from the east end of Main St. Flying everywhere (§8) draws 388 calls at most, up from 382. |
| D78 | Walk mode (step 7.10), filling in PLAN's sketch: (1) the doors into the walk-in rooms swing open as you come near, away from you, and shut once you've gone (the owner's choice at the check, 2026-12-25; at first you passed through them shut). The town is still built with them shut, and no shot holds an open one; (2) five interiors can be walked into: the diner, the laundromat, the gas station's store, the motel's room 1 and the school. The apartment is on the 4th floor with no stairs, so only its shots lead there, and walking stays in the room; (3) running is 6 m/s, slower than flying's 9; (4) you walk through the placed person; (5) the lake and the pond stop you; (6) walking isn't saved, and the app starts flying; (7) a door open on screen is open in a still or a loop exported then. The owner checked all of it, with the pace and the bob, at the step's check (2026-12-25). | Building the doors open would change approved shots of the diner, the motel and the school, and the diner's has to match the prototype. |
| D79 | Jumping (step 7.10b), asked for by the owner at 7.10's check: (1) **decided by the owner (2026-12-25):** Space jumps in walk mode, and P plays and pauses in both. Space still plays and pauses when flying; (2) half a metre high, enough with the feet drawn up for benches, picnic tables and a car's hood (and from there its roof), but no fence; (3) you walk off edges and fall, where 7.10 stopped you at any over 0.4 m; (4) a view saved or exported in mid-air is as high as it looks. **Open for the owner:** the height and the landing | The loop could have been left always playing in walk mode, but pausing is how a still's exact moment is picked. Without falling off edges, there'd be no way down from a table but another jump. |

Add a row whenever a new decision is made (with the owner's approval if it changes scope).
