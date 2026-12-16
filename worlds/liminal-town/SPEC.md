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
3. Click **Save still** for one image, or **Export loop** for a short sequence of frames that loops seamlessly. Both go into a folder the owner picked once.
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
- Exports straight into a folder the owner picks: PNG stills and PNG-sequence loops at 1080p or 4K, with a metadata file.
- Runs on the Virtual Worlds site (GitHub Pages) and locally, with the same features in both.
- Optional CC0 model packs (cars, furniture, nature, city kits). Every model has a procedural fallback, so the app always works without them.

### 2.2 Later (nice to have, only after v1)

- Optional: encode loops to a ProRes `.mov` with `ffmpeg`. Since saving now happens in the browser (§13, D18), this would need a separate local helper.
- Lightning flashes at fixed loop times, loop-safe handheld camera sway, and an "animation step" for choppy PS1-style motion.
- Extra interiors: laundromat, gas station store, school hallway.
- A top-down map view with click-to-teleport.

### 2.3 Out of scope

Walking or animated characters, gameplay, collision, physics, audio, mobile support, browsers other than Safari, Chrome and Edge, VR, realistic or PBR rendering, AI-generated assets, and any asset that isn't CC0.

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
│  │  ├─ camera.ts            # fly controls, shots
│  │  ├─ batch.ts             # merge static meshes by material
│  │  ├─ names.ts             # the safe-name rule for files and presets
│  │  ├─ download.ts          # hands a file to the browser as a download
│  │  ├─ png-text.ts          # stores a still's settings inside its PNG
│  │  ├─ io.ts                # typed save/load functions for presets and downloads (§6.12)
│  │  └─ export.ts            # still + loop export, zip building
│  ├─ world/
│  │  ├─ textures/            # procedural texture generators (PixelBuffer + recipes)
│  │  ├─ kit/                 # box, ground, quad, windows, gable, cyl, tree, wires … (pure builders)
│  │  ├─ props/               # one file per prop family, each with procedural fallback
│  │  ├─ decals/              # cracks, stains, puddles, leaves, litter, weeds, posters
│  │  ├─ assets/              # model loader, PSX conversion, manifest
│  │  ├─ layout.ts            # world map: zones, roads, intersections (data)
│  │  └─ zones/               # downtown.ts, diner.ts, gas-station.ts, motel.ts, … one per area
│  ├─ state/
│  │  ├─ params.ts            # parameter schema (single source for UI, presets, validation)
│  │  └─ moods.ts             # load/validate/apply moods
│  └─ ui/
│     ├─ panel.ts  shots.ts  transport.ts  toast.ts  hud.ts  presets-row.ts
│     └─ style.css
└─ tests/
   ├─ unit/*.test.ts
   ├─ e2e/*.spec.ts
   ├─ golden/                 # prototype parity images (Phase 1 only)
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
- **Forbidden in anything that affects a rendered frame:** `Math.random`, `Date.now`, `performance.now`, unseeded noise and frame-rate-dependent integration. World generation uses seeded RNG (mulberry32), seeded per zone, so the town is identical every launch.
- The light selection (§6.4) depends only on the camera position, so it is stable for a static shot.

### 6.3 PSX material

A single factory, `psxMaterial(options)`, returns a `ShaderMaterial` whose uniforms include **shared references** to global uniform objects. Changing a global changes every material.

Options: `map`, `color`, `emissive`, `tile` (metres per texture repeat, number or [u,v]), `interior`, `sway`, `wet` (receives wetness and snow), `alphaTest`, `twoSided`, `unlit`, `windows` (enables the lit-window attribute path), `side`.

The vertex stage does all lighting (Gouraud): ambient, moon or sun direction, up to `MAX_OUT` outdoor point lights with a squared linear falloff, plus `MAX_IN` interior lights for interior materials. Outdoor light reaching interior surfaces is scaled by `leak` (0.3). It also computes the wet specular highlight, exponential-squared distance fog (interior surfaces use 22% density), ground mist (§6.7), foliage sway, and **vertex snapping** in clip space to a grid of `renderSize / snap`. UVs are passed both normally and pre-multiplied by `w` for the **affine** mix.

The fragment stage mixes affine and perspective UVs by `affine`, samples with nearest filtering, applies alpha test, darkens for wetness, blends snow cover onto up-facing outdoor surfaces, adds emissive and lit-window light, then fog.

**Lit windows** are batched quads with a per-vertex `aWin = (tint.rgb, rand)`. A window is lit when `rand < windows` (the slider). Texture alpha 255 means frame and alpha 128 means glass. The glass RGB holds the blinds or curtain pattern that shows when the window is lit.

### 6.4 Lights

- The registry holds every light: `{ pos, range, color(): Color, intensity(t01): number, kind, interior?: boolean }`.
- Each frame, the **16 outdoor lights** whose spheres come closest to the camera (distance − range, ties broken by id) are uploaded. So are the **4 interior lights** closest to the camera. Unused slots are black.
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

### 6.6 Sky

A large sphere follows the camera and is drawn first without writing depth. It has a vertical gradient from `fogColor` at the horizon to `skyColor` overhead, plus a **horizon glow** band (`horizonColor`, `horizonGlow`) that can be stronger in one direction (`glowDir`, set per area so the lake's glow sits over the mountains).

**Silhouette rings** are flat cut-out bands at 250–450 m, tinted toward the fog: mountains (north, behind the lake), treelines (all around), and the town **water tower** and a **radio mast** with a red beacon that blinks (integer cycles). They're there so the edge of the world reads as land, not void.

### 6.7 Atmosphere extras

- **Ground mist:** an extra fog term that is strongest near the ground and fades over `mistHeight` metres. It's added to the distance fog, so distant low areas (the lake, the field) sink into white.
- **Black lift:** a post-pass floor that keeps the darkest pixels from reaching pure black. The references have lifted blacks.

### 6.8 Water

A subdivided plane (1–2 m grid) using a water shader. It's dark and slightly mirrored: the colour mixes a deep tone with `fogColor` and the horizon glow based on view angle, and point lights give stretched specular streaks. Ripples are a scrolling normal-noise texture moving whole tiles per loop. Rain adds ring ripples on a periodic schedule. Used for the lake, the park pond and large puddles.

### 6.9 Camera and shots

- Free-fly controls: drag to look, WASD to move, Q/E for down/up, Shift for faster, arrow keys to turn, wheel to dolly. While a text field has focus, keys type into the field instead of moving the camera.
- **Shot:** `{ id, name, area, p:[x,y,z], yaw, pitch, fov, mood? }`. Built-in shots live in the project's `presets/shots.json` and ship inside the app. The owner's own shots are saved as described in §6.11. Built-ins have `"builtin": true`, and deleting one hides it rather than removing it (the hidden ids are saved with the owner's shots).
- The camera does not move during a loop unless camera sway (later) is turned on.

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
| | `drops` | Drops on window glass | 0–1 | 0.6 |
| Lights | `lampColor` | Streetlight colour | colour | `#ff9a3c` |
| | `lamp` | Streetlights | 0–2 | 1 |
| | `lampFlicker` | Streetlight flicker | 0–1 | 0.6 |
| | `windows` | Lit windows | 0–1 | 0.22 |
| | `interiorColor` | Interior light colour | colour | `#d8f0e0` |
| | `interior` | Interior lights | 0–2 | 1 |
| | `interiorFlicker` | Interior flicker | 0–1 | 0.4 |
| | `signs` | Signs & storefronts | 0–1.5 | 1 |
| Detail | `clutter` ² | Clutter density | 0–1 | 0.6 |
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
| Loop & export | `loop` | Loop length (s) | 2–20 (step 0.5) | 6 |
| | `fps` | Frame rate | 24 / 30 | 24 |
| | `out` | Output size | 1080 / 2160 | 2160 |

The `phase` column in code marks keys that arrive later. Superscripts here: ² arrives in Phase 2, ³ arrives in Phase 3. A key isn't shown in the UI until its phase is built.

### 6.11 Presets

- **Built-ins** (shots and moods) are part of the project, in `presets/`. They're bundled into the app at build time and can't be changed from the app.
- **The owner's own** shots and moods, and the list of hidden built-ins, are kept in the browser's storage.
- **Back up** downloads them all as one file, `liminal-town-presets_<YYYY-MM-DD>.json`: `{ "app": "liminal-town", "kind": "presets", "version": 1, "shots": […], "moods": […] }`.
- **Restore…** reads such a file and adds its shots and moods to the browser's. Where both have the same id, the file's wins. Nothing the browser has is removed. A file that isn't a backup, or holds a bad name or a built-in mood, is refused with a message and changes nothing.
- The Virtual Worlds site and `localhost` have separate browser storage, and so does each browser. Back up in one and Restore in the other to bring shots across. The backup is also the safety copy if browser data is cleared.

**Mood file** `presets/moods/<id>.json`:

```json
{ "id": "sodium-night", "name": "Sodium night", "builtin": true,
  "values": { "fog": 0.045, "fogColor": "#2d2620", "lamp": 1, "rain": 0 } }
```

A mood may set any schema key except `res`, `fov`, `loop`, `fps` and `out`. When applied, it sets only the keys it lists. The built-in moods and their values are in `DESIGN.md` §4.4.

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
| `getShots()` · `putShots(shots)` | read / replace the owner's own shots (§6.11) |
| `getMoods()` · `putMood(mood)` · `deleteMood(id)` | list (built-in + own) / write / delete one of the owner's moods (built-ins are protected) |
| `backUpPresets(date)` · `restorePresets(file)` | download the owner's shots and moods as one file / add a backup's to the browser's (§6.11) |
| `saveStill(name, png, snapshot)` · `readStillSettings(png)` | download the still with its settings inside, return `{ fileName }` / read them back |
| `beginLoop(snapshot)` · `addFrame(id, i, png)` · `endLoop(id, { cancelled })` | (step 1.10) start the loop's zip / add one frame / add `render.json` and `README.txt` and download it, or drop it if cancelled |

Names are limited to `[a-z0-9-_]`. Anything with `..`, a slash or other characters is refused (`src/engine/names.ts`). The app writes nothing on the computer except these downloads.

### 6.13 World building

- **Kit builders** (pure functions that return meshes): `box` (x and z centre, y bottom, per-face materials, auto-subdivided to a 1.6 m max edge, UVs in metres), `ground`, `quad`, `windows` (batched), `gable`, `cyl`, `tree`, `wires` (catenary line segments with a sag attribute), `fence`.
- **Static batching:** after a zone is built, meshes that never animate are merged per material (`BufferGeometryUtils.mergeGeometries`). Swaying foliage, wires, emissive or flickering parts and particles stay separate. Target: **under 400 draw calls** from any shot.
- **Zones:** each file exports `build(ctx)`, where `ctx` provides the seeded RNG, kit, props, decals, the light registry, dry-volume registration and shot defaults. A zone stays inside its bounds (§9) except for roads and terrain owned by `layout.ts`.
- **Terrain:** flat at y = 0 inside the town. Outside zone bounds and roads there are gentle hills (low-frequency noise, under 6 m), flattened near roads and zones. A ground fill plane extends to ±1000 m.
- **Clutter and decals:** placed by seeded scatter rules per zone and scaled by `clutter`. Decals sit at least 0.015 m above their surface, a layer offset by type, so they never z-fight.

### 6.14 Model assets

- Loaders: GLB/glTF (preferred), OBJ (+MTL) and FBX from `three/addons`.
- Discovery: `src/world/assets/manifest.ts` maps an id to `{ pack: 'kenney/car-kit', file: 'sedan', fallback: 'proceduralSedan', grade?, scale?, palette? }`. The loader searches `assets/models/<pack>/**` for `<file>.glb`, then `.gltf`, then `.obj`, then `.fbx`, so the owner can unzip packs as-is.
- **PSX conversion on load:** replace every material with a PSX material (base colour map and factor, vertex colours if present). Set nearest filtering with no mipmaps. Downscale textures larger than 128 px to 128 px, **unless** `palette: true` (Kenney colour-map palettes keep their size). Apply the pack's **grade** (saturation, value, tint) so bright toy colours match the town (`DESIGN.md` §7). Split triangles with edges over 1.5 m so vertex lighting works. Apply scale so models match real-world size (`DESIGN.md` §6).
- **On the site:** only files in git reach GitHub Pages. A pack's used files must be committed for them to show online. The build bundles only the files the manifest uses.
- **Missing model:** use the procedural fallback and log one warning that names the expected folder. The app never fails because of a missing pack.
- `assets/ASSETS.md` is regenerated by `npm run assets:report`. It lists every model file actually used, its pack, source URL and licence (CC0).

---

## 7. User interface

The prototype's layout and style (see `DESIGN.md` §16): the viewport on the left, a 330 px control rail on the right, and a transport bar under the viewport.

- **Rail sections:** Shots (area dropdown, then shot buttons, Save this view, Copy settings), Atmosphere, Weather, Lights, Detail, PSX look, Camera, Loop & export (including the Saving row: where files go, and Back up / Restore… for shots and moods), Paste settings.
- **Transport:** Play/Pause, a scrubber over the loop, a time readout, Save still, Export loop, Cancel.
- **Keys:** H hides the panels (by putting the `hide-ui` class on `<body>`, which also hides the site's "Worlds" link), Space plays or pauses, F toggles the performance HUD (fps, draw calls, triangles, lights in use).
- **Mood save:** "Save as mood…" asks for a name inside the page (no browser `prompt`) and saves it as described in §6.11.
- Messages show as toasts. Saving errors (no folder, permission refused, a full disk) show a plain message, never a silent failure.

---

## 8. Performance targets

| Target | Value |
|---|---|
| Preview | 60 fps at 480×270 on an integrated-GPU laptop, for any built-in shot |
| Draw calls | under 400 from any shot after batching |
| Triangles in view | under 400k |
| Loop export at 4K | at least 4 frames per second end to end |
| Startup to first frame | under 4 s with all packs present |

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
 z  +45   x −170…−130         │   [ SCHOOL  x −28…50, z 45…130 ]                             ║ (cul-de-sac ends z≈110)
 z +150 ··· forest ··········│··························· forest ·······································
                               S  (+z)
```

| Zone id | Bounds (x; z) | Contents (summary) | Interior |
|---|---|---|---|
| `downtown` | −90…90; −40…40 | The prototype block, extended: shops, laundromat, alley, vacant lot, warehouse, bus shelter, cross street with signal | Diner (exists) |
| `gas-station` | −170…−130; 7…45 | Canopy with fluorescent tubes, pumps, small store, payphone, ice machine, price sign without brands | — (later: store) |
| `motel` | −230…−180; −60…−7 | One-storey L-shaped row of numbered doors, office, VACANCY neon, ice/vending alcove, parking | Motel room |
| `apartments` | −110…−45; −150…−60 | Four 5-storey slab blocks around a courtyard, playground, garages, parked cars | Apartment (4th floor, desk with CRT) |
| `park` | −20…80; −150…−50 | Pond (water), gazebo, globe lamps, benches, paths, trail head | — |
| `suburbs` | 95…260; −60…120 | Houses on both sides of Main St, Maple Ct cul-de-sac, porches, fences, hoops | — |
| `school` | −28…50; 45…130 | Two-storey brick school, parking lot, flagpole, sports field, bleachers, bus shelter on Elm | — (later: hallway) |
| `forest` | everything else within ±450 | Pines, fallen logs, trail, power-line cut | — |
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
| 3 | Quaternius — Posed Background Characters | https://quaternius.com | `assets/models/quaternius/posed-characters/` | The optional lone distant silhouette (`DESIGN.md` §11) |

Rules: only CC0 packs. Some Quaternius packs have a free tier plus a paid "Source" tier; use only the free CC0 downloads. Poly Pizza and Sketchfab models are **not** allowed unless they're individually marked CC0 and the owner approves. Most of Poly Pizza is CC-BY, which requires credit.

---

## 11. Testing

| Kind | Tool | What |
|---|---|---|
| Typecheck | `tsc --noEmit` | strict, zero errors |
| Unit | Vitest | loop maths, periodic noise (value at 0 equals value at 1), seeded RNG, light selection, parameter schema and mood validation, layout validation (no overlapping zones, roads connected), path sanitising, tessellation, scatter determinism |
| Browser | Playwright + Chromium (headless, flags `--use-angle=swiftshader --enable-unsafe-swiftshader`) | app boots with **zero** console errors; each built-in shot renders; **seam test** (frame at `t01=0` equals `t01=1`, and the midpoint differs); **determinism** (the same frame twice is identical); **dry test** (an interior wall looks identical with rain on and off); export writes the expected files and sizes. Save tests use the browser's private test folder (Origin Private File System) in place of a picked folder, since a headless browser can't use the picker |
| Parity (Phase 1 only) | Playwright | the new app and `reference/prototype.html` render the same shots within a mean absolute difference of ≤ 3/255 per channel |
| Visual review | Playwright → `tests/artifacts/*.png` | contact sheets for each area. Claude looks at them before asking the owner to check. |

Commands: `npm run typecheck`, `npm test`, `npm run e2e`, `npm run check` (all three), `npm run shots` (writes contact sheets to `tests/artifacts/`).

---

## 12. Acceptance criteria for v1

1. All nine areas exist, connected by roads, and each has at least 3 built-in shots that match its brief in `DESIGN.md` §14.
2. Every built-in mood looks right in every area. Nothing becomes pure black or blown-out white unless intended.
3. 4K loop export of any shot with any weather passes the seam test and imports into Resolve as one clip that loops invisibly (checked by the owner).
4. The app runs with zero model packs installed and looks better with them installed.
5. `npm run check` passes, and the performance targets in §8 are met on the owner's machine.
6. The app opens from the Virtual Worlds map on GitHub Pages, and saves stills and loops into the chosen folder there as well as locally.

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
| D14 | Phase 1 copies the prototype where it and DESIGN disagree on four wall details: stucco grime hangs down (DESIGN: rises), siding planks are 0.3 m (0.2 m), green-grey stucco is `#768074` (`#76806f`) and beige siding is `#969280` (`#96927f`). DESIGN stays as written, and the owner chooses again at M1 (owner's choice) | Step 1.7 checks that the new town matches the prototype. |
| D15 | Runs on GitHub Pages as the `worlds/liminal-town/` folder of the Virtual Worlds site, built and published by a GitHub Actions workflow. `npm run dev` stays for local work. Replaces D2 (owner's choice) | The owner keeps every world on one site in one repo. The workflow means no built files are committed. §4.1 |
| D16 | ~~Saving goes into a folder the owner picks with the browser's folder picker, on the site and locally. The dev-server file bridge from step 0.2 is removed~~ Replaced by D18, except that the file bridge stays removed (owner's choice) | GitHub Pages has no server. One way of saving means what's tested locally is exactly what runs online. Chrome and Edge, which have the picker, were already the target browsers. §6.12 |
| D17 | Built-in shots and moods are bundled into the app. The owner's own are kept in the browser ~~and copied to the save folder's `presets/`, and the folder's copy wins~~; since D18 a backup file carries them (owner's choice) | The site and `localhost` have separate browser storage. The folder keeps them in step, and it's the backup. §6.11 |
| D18 | Saving is plain browser downloads into Downloads: a still is one PNG with its settings stored inside, a loop is one `.zip`, and the owner's shots and moods are backed up and restored as one `.json`. No folder picker. Safari joins Chrome and Edge as a target browser. Replaces D16 (owner's choice, step 1.4 review) | The owner downloads, posts and deletes, and keeps no render folder. Chrome won't let a site pick Downloads itself, and Safari has no folder picker, which the owner uses. Downloads work the same everywhere. §6.11, §6.12 |

Add a row whenever a new decision is made (with the owner's approval if it changes scope).
