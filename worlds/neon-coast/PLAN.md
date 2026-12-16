# Neon Coast — PLAN

A loopable, renderable retrowave coastal city for music projects. One Three.js scene, seven moods, fifteen saved shots, and frame-exact loop export. Since step 1.3 it's a Vite project: `index.html` (markup and CSS) plus `src/main.js` (the whole v3 "PS4 look" script, not yet split). The original single-file prototype and its eight parts are kept in `reference/` (`cat reference/p[0-9].html > reference/prototype.html`).

This plan takes the single-file prototype to a real project in VS Code. Then it raises fidelity with free, downloaded assets.

---

## Kickoff prompt (paste this to start each new session)

Each session should cover one or two steps, so the context window stays small. Start a fresh session and paste:

```
Continue the Neon Coast plan: worlds/neon-coast/PLAN.md.

1. Read PLAN.md: "How to work this plan", §0 Ground rules, the Decisions log, and the Review notes. Skim the rest only as the step needs.
2. Find the first unchecked step ("- [ ]") under "Steps". That is today's step. Don't start any later step.
3. Read only the files that step needs. Before changing anything, tell me in 2–3 lines what you'll do and which files you'll touch.
4. Do the step. Run the checks in its "Done when".
5. When it's done and verified, check it off in PLAN.md yourself: change "- [ ]" to "- [x]" and add one indented line under it: the date, what changed, and anything left over. If it isn't fully done, leave it unchecked and write down where you stopped.
6. Ask me whether to commit. Don't commit or push unless I say yes.
7. If the step was small and this session is still short, offer the next step. Otherwise tell me to start a new session.
```

## How to work this plan

- **Steps** are the `- [ ]` items in §§2–5, in order. One step is one unit of work, and each has a "Done when".
- **Check off steps yourself.** When Claude finishes and verifies a step, Claude changes `- [ ]` to `- [x]` in this file and adds a one-line result under it. Never check off a step whose checks didn't pass.
- **If a step depends on a decision** that isn't in the Decisions log yet, ask the owner first and record the answer.
- **Model suggestions** follow each step (`Model · effort`). They're advice only. Rough logic: Haiku for mechanical work, Sonnet for well-specified work, Opus for refactors and shader or rendering work where subtle mistakes are expensive.
- The §6 testing checklist is a reusable list for every milestone, not a set of steps. It uses plain bullets on purpose.

---

## Review notes (2026-12-13)

These came from comparing the plan with the current code, the prototype and the Virtual Worlds site. The steps below already account for them.

1. **Entry file renamed (fixed).** `worlds.js` sent the map's Enter button to `worlds/neon-coast/`, but the folder had only `neon-coast.html`, so Enter returned a 404. The file is now `index.html`. `src/p1.html` also loads the site's world kit (`../../shared/world-kit.js`), which adds the "Worlds" back link and makes downloads work off Claude. The test scripts, `worlds.js` and the README now use the new name.
2. **The publishing target changed.** The plan was written for a Claude artifact. The world now ships on the Virtual Worlds site (GitHub Pages, built by `scripts/build-site.mjs`). This affects ground rule 5, the old single-file build target (Phase 1 step 3), Phase 4 and old open question 2. Three.js no longer has to come from jsdelivr, because npm can bundle it. A single-file "lite" build is only needed if decision D1 says so.
3. **The plan didn't cover the site's rules for built worlds.** Once `worlds/neon-coast/package.json` exists, every push runs `npm ci`, then `typecheck` and `test` if present, then `build`, on a GPU-less Ubuntu runner. Then it publishes only `dist/` (which must contain `index.html`). So:
   - use `base: './'`;
   - commit `package-lock.json`;
   - inject the world kit with a Vite plugin (copy Liminal Town's `vite.config.ts`);
   - don't make the slow SwiftShader harness the `test` script; use `e2e` or `shots`, as Liminal Town does.
4. **For now, the whole folder is public.** Until a `package.json` exists, the site copies `worlds/neon-coast/` as-is, so `PLAN.md`, `tests/`, the `src/` parts and the contact sheet are published along with `index.html`. This is harmless, and it ends at step 1.3.
5. **`src/` is already taken.** It holds the prototype parts p1–p8, but Vite expects modules there. Step 1.3 moves the parts and the prototype into `reference/`, as Liminal Town does with `reference/prototype.html`.
6. **The tests are already in `tests/`, but they aren't portable.** They hard-code:
   - `/home/claude/nc` paths and `/home/claude/nc/out` for output;
   - `/usr/bin/google-chrome` with SwiftShader flags;
   - a three.js copy in `vendor/`, which doesn't exist;
   - a Linux font path in `sheet.py`.

   `sheet.py` only builds the old v2-vs-v3 before/after sheet, and it needs `v2_*` renders that aren't here. `cropvar.py`, `variants.py`, `listr.py` and `ui2.py` are one-off scratch scripts. `dbgsub.py` is the NaN-guard pattern from §6.
7. **Golden images were in the wrong order.** The old Phase 1 captured goldens (step 5) after the split (step 2), but the diff needs a "before". The baseline now comes first (step 1.2).
8. **"A third interior" would be the fourth.** Hotel room, arcade and Last Call bar already exist. A diner would also overlap Liminal Town's empty diner, so a garage stairwell (or something new) keeps the two worlds distinct.
9. **The Apple point-size cap isn't hit today.** The halo shaders clamp `gl_PointSize` to at most 420 px, which is under Apple's 511 px cap. The clamp is the real limit. Halos → quads (step 2.4) still helps portability (WebGL only guarantees 1 px) and lets big close-up halos past 420 px, but it's less urgent.
10. **Downloads off Claude now work.** On the site, the world kit provides `window.claude.use('downloads')`, and the prototype's anchor fallback stays. "Export to folder" also works now, because the world is the top-level page, not an artifact iframe.
11. **Git LFS and Pages don't mix by default.** The publish workflow's checkout doesn't fetch LFS files, which would ship as pointer stubs. Simplest: commit the processed assets (under 100 MB per file) and gitignore the raw downloads. Otherwise, add `lfs: true` to the checkout.
12. **Three.js version.** Liminal Town uses three 0.187. Neon Coast stays pinned to 0.170 through Phase 1 so the goldens can match. Upgrading is a separate, optional step (2.8).
13. **These claims are still accurate:**
    - the `window.__city` shape, `__cityStats()` and `__cityDbg`;
    - 7 moods (6, plus VHS Midnight derived from Magenta Night);
    - 15 shots;
    - 3 cascades in a 6144×2048 atlas, with splits 14 / 48 / 170;
    - 20 outdoor and 8 interior lights per frame;
    - the 3.5 GB zip split;
    - no `Math.random`, and `performance.now` only for the live clock and texture timing.

---

## Decisions log

Settled by the owner in step 0 (2026-12-13).

| # | Question | Answer |
|---|---|---|
| D1 | Keep a single-file "lite" build (procedural only, publishable as one Claude artifact)? *(was Q2)* | No. The site is the only target. |
| D2 | Test harness: keep Python + Pillow, or port it to `@playwright/test` (Node) like Liminal Town? | Keep Python + Pillow through Phase 1; consider porting later. |
| D3 | Plain JS with JSDoc, or TypeScript? | JS + JSDoc, with `tsc --checkJs` as `typecheck`. |
| D4 | Target hardware for the live preview, which decides the default preset? *(was Q1)* | MacBook M2 Pro is the main machine. Default to the full PS4 preset; lighter presets are opt-in or auto-suggested. |
| D5 | CC-BY assets: show credits in the UI, or only in `CREDITS.md`? *(was Q3; needed before Phase 3)* | Both: credits in the UI and in `CREDITS.md`. |
| D6 | Add a video export path (WebCodecs → MP4) next to PNG frames? *(was Q4; needed before Phase 4)* | Yes, add the video export (step 4.2). |

---

## 0. Ground rules (do not break these)

1. **Loop determinism.** Everything animated is a function of `t01 = fract(t / loop)` with integer cycle counts (`cyc(rate) = max(1, round(loop * rate))`).
   - World code must never use `Math.random()`, `Date.now()` or `performance.now()`. Use `mulberry32`, `hash1` and `pnoise`.
   - Export frames are rendered with `renderAt(i / N, i, samples)`. Frame `N` must equal frame `0`.
2. **No real brands or IP.** No game names, logos, real businesses, real car makes or copied landmarks. Use invented sign names only. Asset licences must allow this use (see §4).
3. **Keep the hooks.** `window.__city` keeps its shape: `{setShot, set, render, renderLive, pause, SHOTS}`. So do `window.__cityStats()` and `window.__cityDbg`. The test harness depends on them.
4. **Every effect has an off switch.** The PS4/PS3/PS2 presets must keep working, so slower machines can drop down.
5. **Static files only.** The build is static files with no server, published through the site's built-world path (see Review note 3). Ship every asset inside the build. Only rely on a CDN if D1 brings back the single-file artifact; the artifact host allows scripts from `cdn.jsdelivr.net` only.

---

## 1. Where things are now (v3)

| Area | State |
|---|---|
| Renderer | Three.js r170 (npm `three@0.170.0`, bundled by Vite). Custom `ShaderMaterial`s share a global uniform object `G`. Linear workflow, `ColorManagement` off. |
| Geometry | All procedural. Static geometry is merged per material (`RAW` → `flushStatic()`). Custom buffers for windows, palms, bulbs, halos, cars and rain. |
| Textures | Procedural canvas and `PB` pixel buffers. Hero textures are 1024² (asphalt, sand, planks) and 512² (stucco, walk). Normal maps come from luminance (Sobel), with height in alpha for puddles. Plus one detail normal map. |
| Lighting | Registry of point and spot lights. The nearest 20 outdoor and 8 interior lights are chosen per frame. GGX specular, split-sum environment approximation, hemisphere ambient. |
| Shadows | Sun or moon, 3 cascades (splits 14 / 48 / 170 m) in one 6144×2048 atlas. Hardware PCF, texel snapping. |
| Post | Half-res SSAO with bilateral blur. Half-res SSR, with roughness taken from the mip chain, water and rain ripples bending the ray, and a blur. Half-res volumetric light (key light through the cascades, plus local lamps). Two-level bloom, reflection streaks, soft roll-off tonemap (Filmic optional), grade, VHS layer, TAA (Catmull-Rom history, YCoCg clamp), sharpen or FXAA, PS2 options. |
| Export | K jittered sub-frames per frame, spread across the shutter (motion blur stays loop-safe). Stored zip split under 3.5 GB, or "Export to folder" (File System Access API, Chrome/Edge, top-level page only). |
| Content | 7 moods, 15 shots, 3 interiors (hotel room, arcade, Last Call bar), motel, pier, causeway traffic, hill overlook, downtown. |
| Site | Folder world at `worlds/neon-coast/` (entry `index.html`), with the world kit loaded for the back link and downloads. |
| Tests | Python Playwright + headless Chrome (SwiftShader) in `tests/`, not yet portable (Review note 6). Modes: load, shots, extras, seam, rain, export, perf. Plus a contact-sheet builder. |

Known limits:
- On an M2 Pro, PS4 at 1080p runs at about 58 fps and does not hold 60 on the heavier shots (`PERF.md`).
- A live frame is about 450 draw calls and 600k triangles at 1080p.
- Load is slow under SwiftShader (mostly shader compile).
- Halo point sprites are clamped to at most 420 px (Review note 9).

---

## Steps

### Step 0 — Decisions

- [x] **0. Settle the open decisions.** Ask the owner D1–D6 (with AskUserQuestion, at most 4 per call) and fill in the Decisions log. If D5 or D6 isn't decided yet, mark it "defer to Phase 3/4" instead.
  _Sonnet 5.5 · low_ · Done when: D1–D4 have answers in the log.
  2026-12-13: D1–D6 answered and logged. Left over: the real frame rate on the M2 Pro is unmeasured (step 1.10); D5's in-UI credits need building in Phase 3.

---

## 2. Phase 1 — Move into a real project (no visual change)

Goal: the same pixels, from a maintainable codebase.

- [x] **1.1 Make the test harness portable.**
  - Replace every hard-coded path with paths relative to the script: `ROOT` = the world folder, output to `tests/out/` (gitignored).
  - Use Playwright's bundled Chromium, not `/usr/bin/google-chrome`. Keep the SwiftShader flags behind an env var, so it can also run on the real GPU.
  - Route jsdelivr to a local three.js copy only when `NC_OFFLINE=1`.
  - Add `NC_URL`, so the harness can target a served build (Vite output can't run from `file://`).
  - Add `tests/requirements.txt` (playwright, pillow).
  - Fix the font path in `sheet.py`, and make the sheet work without the `v2_*` before/after images.
  - Move the scratch scripts (`cropvar`, `variants`, `listr`, `ui2`) into `tests/scratch/`, or delete them, whichever the owner prefers.

  _Sonnet 5.5 · medium_ · Done when: `python3 tests/harness.py load` and `python3 tests/errs.py` run on this Mac against `index.html` with zero page errors.
  2026-12-13: Harness is portable (paths from the script, bundled Chromium, `NC_URL`/`NC_OFFLINE`/`NC_SWIFTSHADER`, output in `tests/out/`); `load` and `errs.py` pass on the M2 Pro GPU with zero errors. Scratch scripts moved to `tests/scratch/`. Run `source .venv/bin/activate` first (setup is in `tests/harness.py`). Left over: in one long back-to-back run, `dbgsub.py`, `ui2.py` and `cropvar.py` timed out (page load, screenshot, browser launch), then passed twice on rerun. Most likely cause: the Mac was sleeping during that run (`pmset -g log`), so prefix long runs such as 1.2 with `caffeinate -i`. Pillow warns that `getdata` goes away in 14 (pinned `<14`).

- [x] **1.2 Capture the golden baseline from the prototype.**
  - Render 15 shots × sunset/night/rain at 1080p with 4 samples into `tests/golden/` (gitignored; too big to commit).
  - Render a second pass and diff it against the first, to measure the noise floor and set the tolerance.
  - Record the seam, rain and export results from the prototype, as the "before" numbers.

  _Sonnet 5.5 · low_ · Done when: 45 golden PNGs exist, and the tolerance and baseline results are written under this step.
  2026-12-13: 45 goldens captured from the prototype on the M2 Pro GPU (`tests/golden.py capture`, 165 MB, gitignored). Each image starts from the load-time settings, so order doesn't matter. Compare with `tests/golden.py diff`.
  Noise floor: zero (second pass bit-identical). Tolerance: per image, mean channel difference ≤ 0.05 (of 255) and ≤ 0.1% of pixels off by more than 8.
  Before numbers: load has 0 errors or warnings. Seam: 0 pixels changed between t=0 and t=1 in all 6 cases; last→first / normal step = 3.935/4.656, 9.932/10.404, 5.106/5.504, 4.499/5.212, 3.631/4.237, 5.632/6.684. Rain changed pixels: hotel 10118, arcade 56007 (both only through the openings), bar 0, room 0. Export (2 s, 24 fps): 48 frames `frame_00000`–`frame_00047` + `loop_info.txt`, 1920×1080, 194,518,617-byte zip.
  Left over: the goldens exist only on this Mac and match only this GPU. To rebuild them after 1.3 moves the prototype, set `NC_HTML` to its new path.

- [x] **1.3 Scaffold Vite and port the prototype as one module (still no split).**
  - Move `src/p*.html` and a copy of `index.html` into `reference/` (`reference/prototype.html`).
  - Add `package.json` with `three@0.170.0` (exact) and `vite`, plus the scripts `dev`, `build`, `preview`, `typecheck` (per D3), `e2e`/`shots` for the harness, and a fast `test` (or none).
  - Copy Liminal Town's `vite.config.ts` pattern: `base: './'`, the world-kit plugin, and `optimizeDeps.entries: ['index.html']`.
  - New `index.html` holds the markup and CSS, and `src/main.js` holds the whole script verbatim, importing three from npm instead of the importmap.
  - Add a `.gitignore` (node_modules, dist, tests/out, tests/golden).

  _Opus 5.5 · high_ · Done when: `npm run build` gives `dist/index.html`, the goldens match within tolerance, and harness `load` has zero errors.
  2026-12-13: Vite 8.4.0 + three 0.170.0 scaffold. `index.html` + `src/main.js` (script verbatim, plus one `// @ts-nocheck` line); prototype and parts in `reference/` (their world-kit path is now `../../../shared/`, so the prototype still runs from disk). `vite.config.js` copies Liminal Town's pattern (world kit injected first in `<head>`). The harness now serves `dist/` itself by default and routes the world kit in; `NC_HTML=reference/prototype.html` still targets the prototype. Scripts: `dev`, `build`, `preview`, `typecheck`, `e2e` (build + load + errs), `shots` (build + golden diff), no `test`. Results: build OK (673 kB JS), typecheck passes, load and errs have 0 errors, goldens bit-identical (45/45, max diff 0). Left over: `typecheck` only checks `vite.config.js` until the splits remove `@ts-nocheck` (add `@types/three@0.170.0` then). The Archivo font still comes from Google Fonts (ground rule 5; bundle it later).

- [x] **1.4 Split A: `core/` and `textures/`.**
  - `core/` holds the clock, rng (`mulberry32`, `hash1`, `pnoise`), params and moods, and the uniforms `G`.
  - `textures/` holds the procedural generators and the normal-map builder.
  - Set the pattern for shared state (explicit imports and exports, no new globals beyond the hooks).

  _Opus 5.5 · high_ · Done when: the goldens match and the seam test passes.
  2026-12-13: `src/core/` = `params.js` (MOODS, STYLE_PS4/3/2, DEFAULTS, P), `rng.js`, `clock.js` (`cyc`), `math.js` (`smooth`, `lerp`, `D2R`), `uniforms.js` (NO, NI, G), `linear.js` (ColorManagement off, imported first, so colours built at module load stay linear). `src/textures/` = `pixels.js` (RNG, PB, `cv`, ALLTEX/NRMTEX), `neon.js`, `normals.js` (`nrm`), `generate.js` (`makeTextures`). Code moved verbatim, plus exports and JSDoc; the new modules are type-checked (`@types/three@0.170.0` added). Shared-state pattern: one module-level object, mutated in place and imported where needed (P, G). Anything that needs the renderer gets bound from main (`bindShadowAtlas`). Results: typecheck and build pass, load and errs 0 errors, goldens 45/45 bit-identical (max diff 0), seam numbers identical to the 1.2 baseline. Left over: none. `main.js` keeps `@ts-nocheck` until 1.8.

- [x] **1.5 Split B: `materials/`.** Move the `M()` factory into `materials/`, and the shader chunks into `.glsl` files imported with `?raw`.
  _Opus 5.5 · high_ · Done when: the goldens match, and harness `load` has zero shader warnings.
  2026-12-13: `src/materials/` = `glsl/` (`light.glsl`, `sky.glsl`, `world.vert.glsl`, `world.frag.glsl`, extracted verbatim), `chunks.js` (imports them with `?raw` and adds `#define NO/NI` from `core/uniforms.js`; exports LIGHT_GLSL, SKY_GLSL, VS, FS), `factory.js` (`M` with a `MatOpts` typedef, `keepAlpha`, `bindTextures` for M's default textures), `library.js` (`makeMaterials(TX)` → MAT, PAINTS, CARMAT, DYN), `signs.js` (SIGNS, `signMat`, `tubeMat`, hum/buzz/dropout/steady). `main.js` calls `bindTextures(TX)` after `makeTextures()`, and `makeMaterials` where MAT used to be built: three.js sorts opaque draws by material id, so creation order is kept. Results: typecheck and build pass, load and errs 0 errors or warnings, goldens 45/45 bit-identical (max diff 0), seam numbers identical to the 1.2 baseline. Left over: the one-off inline shaders (blob, bulb, halo, car, screen, glass, beam, sky mesh, water, rain, dust, post passes) stay in `main.js`; they move with their modules in 1.6 (world) and 1.7 (render).

- [x] **1.6 Split C: `world/`.** Terrain, roads, hotels, interiors, palms, cars, pier, causeway, garage and downtown, with one module per area.
  _Sonnet 5.5 · high_ · Done when: the goldens match, and `__cityStats()` reports the same draw calls and triangles as the baseline.
  2026-12-13: `src/world/` = `refs.js` (TX, MAT, PAINTS, CARMAT, DYN and `root`, bound once from main with `bindWorld`, then read as live imports), `batch.js` (RAW, `put`, `box`/`B`, `quad`, `flushStatic`…), `footprint.js`, `terrain.js`, `windows.js`, `blobs.js` (plus the blob mesh and `blobMat`), `tubes.js` (the shared neon tube materials, made by `makeTubes()`), and one module per area: `hotels`, `room`, `motel`, `arcade`, `bar`, `garage`, `downtown`, `streets` (with streetlights and benches), `palms`, `beach`, `pier`, `hill`, `causeway`, `cars`, `props`. `index.js` `buildWorld()` runs them in the prototype's order, so material ids and the seeded generators are unchanged. The light registry, halo list and bulb list moved early to `src/lights/registry.js`, because the world fills them. The code moved verbatim, plus JSDoc and a few inline type casts; every new module is type-checked. `main.js` is down from 1615 to 917 lines. Results: typecheck and build pass, load and errs have 0 errors or warnings, goldens 45/45 bit-identical (max diff 0), seam numbers identical to the 1.2 baseline. Draw calls and triangles are identical to the pre-split code on load and on all 45 shot × mood renders, both live and 4-sample export. Note: the live count varies by ±1 call from run to run, because the TAA jitter depends on how many frames ran since load, which moves frustum culling. Compare live stats with `taa:0`. Left over: the world's dynamic meshes (bulbs and halos, causeway traffic, screens, fan and curtains, storefront glass, searchlight beams, sky and ocean, rain and dust) are still in `main.js`, next to the per-frame `update()` that drives them. They go with 1.7 (lights/render) or 1.8. The draw-count check is now `tests/stats.py` (`capture` / `diff` / `compare`, like `golden.py`; `npm run stats` builds and diffs). Its baseline `tests/golden/stats.json` was captured after the split and is identical to the pre-split measurement.

- [x] **1.7 Split D: `lights/` and `render/`.**
  - `lights/` holds the registry, the pick and the halos.
  - `render/` holds the shadows, the post passes, TAA and `renderAt`.

  _Opus 5.5 · xhigh_ · Done when: the goldens match, the seam test passes, and the NaN-guard capture is clean.
  2026-12-14: `src/lights/` adds `pick.js` (`pick`, which now takes the camera position, and `updateLights`) and `halos.js` (bulbs, bulb halos and light halos; `HALO_FS` and the shared `HALO_K` uniform). `src/render/` = `renderer.js` (`initRenderer`, `W`/`H`, every render target, `setTexFilter`, `sizeTargets`), `camera.js` (`cam`, `VIEW` = the saved yaw and pitch, `aim`, `applyCamMove`), `shadows.js` (`initShadows`, `shadowPass`), `post.js` (`makePost`, every post material, `pass`/`blur`, `renderScene`, `updatePost`), `frame.js` (`update`, jitter and TAA history, `renderAt`, `resize`). The animated parts 1.6 left in `main.js` went to `src/world/` (`traffic`, `screens`, `fan`, `glass`, `searchlights`, `sky`, `water`, `weather`), each with its own per-frame update and built by `buildAnimated()` in `index.js`. `refs.js` also holds `scene` and `NOSHADOW` now. Every material and mesh is still created in the prototype's order (material ids). The code moved verbatim, plus JSDoc; shader strings inside build functions gained 2 spaces of indentation (whitespace only). `main.js` is down from 917 to 302 lines: shots and controls, `setRes`/`fit`, UI, export and the hooks. Results: typecheck and build pass, load and errs have 0 errors or warnings, goldens 45/45 bit-identical (max diff 0), stats identical to the baseline, and the seam, rain and export numbers are identical to 1.2 (export zip 194,518,617 bytes). The NaN-guard capture is clean, and its 8 sub-frames are bit-identical to a pre-split build at full res. The live view, which the goldens don't cover, was also compared with a pre-split build: TAA off is bit-identical, and TAA on is bit-identical once the jitter phase is aligned. Left over: live TAA frames depend on how many frames ran since load, so before comparing them, step `renderLive` until `__cityDbg.PU.uFrame.value===15`, then `setShot` (which resets the history). That check is a scratch script, not in `tests/`; worth adding for 1.8. TypeScript 7 ignores a JSDoc `@type` on a `const` that directly follows `{`, so type arrow parameters inline. The Mac slept mid-run again (woke at 11:31), which paused the rain and export runs; both finished afterwards.

- [x] **1.8 Split E: `ui/` and `export/`.**
  - `ui/` holds the groups, presets, saved shots and copy/paste. `export/` holds the zip and the folder export.
  - `main.js` is left as thin wiring.
  - The hooks keep their shape (ground rule 3).

  _Sonnet 5.5 · high_ · Done when: the full §6 checklist passes (perf excepted).
  2026-12-14: `src/ui/` = `groups.js`, `controls.js` (rail, moods, render styles), `shots.js` (built-in and saved), `share.js` (copy/paste), `camera-input.js`, `transport.js`, `view.js` (`setRes`, `fit`), `toast.js`, `dom.js`. `src/export/` = `zip.js`, `save.js`, `output.js` (output size and picture), `still.js`, `loop.js`, `folder.js`. The hooks are in `src/hooks.js`, same shape. `main.js` is down from 302 to 48 lines and `@ts-nocheck` is gone, so all of `src/` is type-checked. Code moved as is, apart from `init…()` wrappers, shared state in `transport` and `job`, and JSDoc. New `tests/ui.py` (`npm run ui`) covers what the goldens don't: every control, button, key, mouse input, saved shot, copy/paste, the stills and loop/folder exports, the hooks and live TAA frames (it fakes the page clock and rAF, so the jitter leftover from 1.7 is settled). Its baseline `tests/golden/ui.json` was recorded from the pre-split build. Results: typecheck and build pass, load and errs 0 errors (dev server too), UI identical in all 174 states, goldens 45/45 bit-identical, stats identical, seam, rain and export numbers identical to 1.2, NaN-guard capture and 18 spot-check renders bit-identical to pre-split, contact sheet regenerated in `tests/out/`. Perf not run (step 1.10). Left over: the folder picker is faked in the test, so try "Export to folder" once by hand in Chrome.

- [x] **1.9 Single-file "lite" build (only if D1 = yes; otherwise check it off as "skipped per D1").** Add `vite-plugin-singlefile` behind `npm run build:lite`.
  _Sonnet 5.5 · low_ · Done when: `dist-lite/index.html` opens from disk with three bundled inline, and the goldens match.
  2026-12-14: Skipped per D1 (the site is the only target). No code changes. Left over: none.

- [x] **1.10 Real-GPU perf overlay.**
  - Add a `?perf` flag that shows GPU time per pass (`EXT_disjoint_timer_query_webgl2` where available), draw calls, triangles and JS frame time.
  - The owner opens it on their own machine (or Claude runs headed Chrome), and the numbers per preset go in `PERF.md`.

  _Sonnet 5.5 · medium_ · Done when: `PERF.md` has PS4/PS3/PS2 numbers from at least one real GPU.
  2026-12-14: `?perf` overlay added (`src/render/perf.js`, `src/ui/perf.js`), plus `tests/perf.py` (`npm run perf`) and `PERF.md` with M2 Pro numbers, on battery. Per-pass times use read-back waits, not `EXT_disjoint_timer_query_webgl2`, which gave per-pass values as large as the whole frame on this GPU. PS4 1080p: 16.9 ms median shot, 20.2 ms worst, about 58 fps live; PS3 4.1 ms; PS2 1.4 ms. Volumetrics is the biggest PS4 cost, then shadows. Results: typecheck and build pass, load and errs 0 errors, goldens 45/45 bit-identical, stats and UI identical. Left over: PS4 is over 16.7 ms in 16 of 30 runs, and no run is over 25 ms, so 2.1's auto-suggest would not trigger on this Mac; not measured on mains power or another GPU.

- [x] **1.11 Check the site publish.**
  - Run `node scripts/build-site.mjs --quick`, serve `_site/`, enter Neon Coast from the map, and check that the "Worlds" back link returns to its island.
  - Run the full build (no `--quick`) once, to prove CI's `typecheck` and `test` pass without a GPU.

  _Sonnet 5.5 · low_ · Done when: both builds succeed and the round trip works. **Phase 1 done.**
  2026-12-15: No code changes. The `--quick` build publishes only Neon Coast's `dist/` (`index.html` + one JS bundle). The round trip was driven in Chromium (map → Enter Neon Coast → `__city` ready → "Worlds" link → `#neon-coast` → map re-selects Neon Coast) at the site root and under a `/virtual-worlds/` subpath like a Pages project site: no page errors, no 4xx. The full build passes (Liminal Town typecheck + 234 tests; Neon Coast typecheck, no `test` script, so CI needs no GPU), and so does a full build from a clean copy of only the files git would commit (same bundle hash). All 382 relative imports match on-disk case, which matters on Linux CI. **Phase 1 done.** Left over: the live Actions run is step 4.1. `index.html` still loads Archivo from Google Fonts, which goes against ground rule 5 (Liminal Town bundles it); fix that in a Phase 2 session.

---

## 3. Phase 2 — Recommended next steps (procedural, no assets yet)

In priority order.

- [x] **2.1 Laptop quality preset ("PS4 lite").**
  - 900p, volumetrics at quarter resolution with 12 steps, SSR at quarter resolution, 2 cascades.
  - Update the far cascade every other live frame (exports always render every cascade every frame).
  - Auto-suggest it if the first 60 frames average over 25 ms. Use D4 and `PERF.md` to pick the default preset.

  _Sonnet 5.5 · medium_ · Done when: the preset works live, exports are identical to PS4 at the same settings, and the seam test passes.
  2026-12-15: "PS4 lite (laptop)" button = PS4 + 900p + a new live-only `lite` setting ("Live preview effects": Full / Lighter), plus a 1600×900 resolution option. Lite live frames use quarter-res SSR and volumetrics (a 12-step copy of the volumetric shader; the PS4 shader source is unchanged) and 2 cascades (splits 0/20/170) with the far one redrawn every other frame and on every cut; exports ignore `lite` (`src/core/params.js`, `src/render/{renderer,post,shadows,frame}.js`, `src/ui/{groups,controls}.js`). New `src/ui/suggest.js`: after 10 warm-up frames, if the next 60 average over 25 ms on full PS4, a banner offers the switch (never automatic); the default stays PS4 per D4. Results: typecheck and build pass; goldens 45/45 bit-identical; stats identical; load and errs 0 errors; seam passes (t0 = t1, every seam step under the normal step); exports with lite on (after live lite frames) byte-identical to lite off at 1080p and 900p, 24 shot × mood cases; live lite seam identical; no NaN/black regressions. UI golden re-captured on purpose (new control and button, `lite` in settings and `loop_info.txt`; one extra test frame shifts later TAA jitter; all 48 exported frames unchanged), and a second run matched it. M2 Pro on battery: PS4 lite 8.3 ms median, 9.6 worst, 114 fps live, against PS4 17.0 / 21.0 / 57 (`PERF.md`). `tests/perf.py` now takes preset names and includes PS4Lite. Left over: auto-suggest not seen firing on a real slow machine (only logic-checked); quarter-res SSR is slightly blurrier at edges; not measured on mains power or another GPU. The Google Fonts note from 1.11 is still open.

- [x] **2.2 Depth of field.**
  - Bokeh DoF: CoC from depth, half-res gather, near and far fields.
  - Controls: focus distance, aperture, and "focus on click".
  - Store focus in saved shots. Keep it loop-safe; a focus pull can be an integer-cycle animation.

  _Opus 5.5 · high_ · Done when: it can be turned off, the seam test passes with a focus pull, and the NaN guard is clean.
  2026-12-15: New `src/render/dof.js`: with DoF on, the composite writes the HDR frame before tone mapping (`compHdrMat`, new `rtHDR`), then down (half-res colour + signed CoC), scatter-as-gather bokeh with separate near and far fields (rings of 8i samples, up to 8 rings, rotated per TAA frame or export sub-frame), tent filter, and combine + tone/grade into `rtLDR`. The composite shader is now four concatenated parts (`post.js`); with DoF off it runs exactly as before. CoC is a fraction of the picture height, so it holds across 360p–4K; a narrower field of view blurs more. New settings `dof` (off by default), `dofFocus`, `dofAperture`, `dofPull`, `dofFocus2` and `dofCycles` (Camera group; not part of styles or moods). "Focus on click" (`src/ui/focus.js`) reads the depth under the click through a 1-pixel pass. Built-in shots focus on their aim target, and saved views store their focus. The focus pull is log-even, dofFocus → dofFocus2 → back, with whole cycles per loop. `__cityDbg` gains `rtHDR`, `rtDofA` and `rtDofB`; `tests/harness.py seam` gains two focus-pull cases. Results: typecheck and build pass; goldens 45/45 bit-identical; stats identical; load and errs 0 errors; seam passes, including the focus pulls (t0 = t1, seam step under the normal step); NaN guard clean (10 export frames × 8 sub-frames with DoF and a pull on, 5 moods: no non-finite values in rtHDR, rtDofA, rtDofB or rtLDR, and no black pixels); focus on click checked (centre 28.1 m against the shot's 28.4 m target, sky → 200 m). UI golden re-captured on purpose (new controls and settings, saved views and copied settings include focus, export `loop_info.txt` carries the keys, pictures differ only after the test turns DoF on), and a second run matched it. Cost on the M2 Pro at 1080p: +1.5 to +4 ms at aperture 0.5, and up to +13 ms at aperture 1 on the fov-34 close-up (`PERF.md`). Left over: the live cost at full aperture on narrow shots is high; fewer rings for live frames would be a cheap fix if needed. The bokeh is a plain disc (no aperture shape or cat's-eye). A thin object under the click can miss by a pixel (the pick reads one texel). The Google Fonts note from 1.11 is still open.

- [x] **2.3 Contact shadows.** A short screen-space ray march toward the key light, plus small capsule or box AO proxies under cars, furniture, stools and palms. This grounds objects that the cascades blur.
  _Opus 5.5 · high_ · Done when: it can be turned off, the 100% crops visibly improve, and the perf cost is noted in `PERF.md`.
  2026-12-15: New `src/render/contact.js`: one half-res pass after SSAO, with two depth-aware blur passes (it reuses SSAO's blur). The pass does a 12-step screen-space march toward the key light, only on surfaces that really face it, with a tolerance scaled by the depth slope. It also computes analytic occlusion from the 32 nearest AO proxies. These are ellipsoids from new `src/world/proxies.js`, registered under cars, palms, benches, bins, loungers, the lifeguard tower, Coco Shack stools, bar stools, the counter, tables, the jukebox, arcade cabinets, chairs and hotel-room furniture. Proxies fade from 30 m, cut at 50 m. The forward pass doesn't keep its light terms apart, so the pass re-estimates key (with the cascade lookup), ambient and the nearest lamps from depth. It writes the share of light kept, and the composite multiplies it in, skipping water and bright emissive pixels. New setting `contact` (slider "Contact shadows" under Render style, 0–1.5): 1 in PS4 and PS4 lite, 0 in PS3 and PS2. With it on, blob decals whose object has a proxy fade within 25–40 m; palm canopy and Coco Shack blobs stay (`blob(..., keep)`). `__cityDbg` gains `rtCS`. Bug found and fixed on the way: half-res pixel centres sit on full-res texel edges, so the depth-normal taps must snap to a texel centre (otherwise the ceilings got stripes). Results: typecheck and build pass. With `contact` 0, goldens are 45/45 bit-identical to the old set and stats are identical (checked twice, before and after the last shader change). With it on: load and errs 0 errors; seam passes (8 cases, t0 = t1, each seam step under the normal step); rain indoors unchanged (bar and room 0 px); export loops seamlessly; no NaN blocks over 24 export sub-frames × 6 shots (a few already-dark pixels reach 0). Baselines re-captured on purpose, and a second run matched each: goldens (every PS4 picture changes); stats (exactly +3 calls and +6 triangles per live frame, +24 and +48 per 8-sample export); UI (new control and setting, pictures, export bytes, `rtCS` in the hooks). Cost on the M2 Pro at PS4 1080p, on battery: +0.6 ms median, +1.1 ms worst; the pass reads about 1.0 ms (`PERF.md`). 100% crops in `tests/out/contact_crops.png` (not committed). Left over: the improvement is real but subtle. The car sill, the gap under benches and the nightstand footing are grounded; bar stools and far street objects barely change, and night scenes change little because the moon key is weak. Raise the default strength if wanted (the slider goes to 1.5). Proxies are axis-aligned, so rotated benches (hill, pier) get a z-aligned ellipsoid like their blobs. Light terms are estimated, so emissive-heavy or interior pixels can be slightly off. PS4 lite cost not measured separately. The Google Fonts note from 1.11 is still open.

- [ ] **2.4 Halo sprites → quads.** Replace the point sprites with instanced camera-facing quads. This removes the 420 px clamp and the dependence on point-size limits (Review note 9).
  _Sonnet 5.5 · medium_ · Done when: the halos match the goldens at normal distances and close-ups no longer clip.

- [ ] **2.5 Instancing pass.** Palms, streetlights, stools, cars and windows become `InstancedMesh` or batched geometry, with frustum and distance culling.
  _Opus 5.5 · high_ · Done when: there are under 250 live draw calls at PS4 quality, the goldens match, and the seam test passes.

- [ ] **2.6 Shader warm-up.** Call `renderer.compileAsync(scene, cam)` behind a loading screen with progress.
  _Sonnet 5.5 · low_ · Done when: there's no first-frame hitch on a real GPU, and the load time is noted in `PERF.md`.

- [ ] **2.7 Optional polish.** Pick any. Each one can be its own session.
  - [ ] Lens flare and dirt for the sun and headlights. _Sonnet 5.5 · medium_
  - [ ] Auto-exposure, locked during export so loops stay seamless. _Opus 5.5 · medium_
  - [ ] A fourth interior: garage stairwell, or something new (not a diner; see Review note 8). _Opus 5.5 · high_
  - [ ] Moving cars on Ocean Drive (conveyor streams, like the causeway). _Sonnet 5.5 · medium_

- [ ] **2.8 Optional: upgrade three.js** from 0.170 toward Liminal Town's 0.187. Re-baseline the goldens first, then upgrade and compare.
  _Opus 5.5 · high_ · Done when: the full §6 checklist passes on the new version.

---

## 4. Phase 3 — Free downloaded assets

Goal: replace the weakest procedural pieces with high-quality free assets while keeping the retrowave identity, the invented names and loop determinism. Needs D5.

### 4.1 Sources (prefer CC0)

| Source | What | Licence |
|---|---|---|
| **Poly Haven** (polyhaven.com) | HDRIs (night city, sunset, overcast), PBR textures, some models | CC0 |
| **ambientCG** (ambientcg.com) | PBR material sets: asphalt, concrete, plaster, wood planks, tiles, carpet, fabric, sand, metal | CC0 |
| **Kenney** (kenney.nl) | Low-poly props, cars, city kits | CC0 |
| **Quaternius** (quaternius.com) | Stylised nature (palms), props, vehicles | CC0 |
| **Sketchfab** (download filter "CC0" or "CC-BY") | Hero props: arcade cabinets, jukebox, neon fixtures, 80s furniture | Check each one; CC-BY needs credit |
| **3D Textures / Share Textures** | Extra PBR sets | CC0 |

Rules:
- Prefer CC0. Allow CC-BY only with a credits entry. Reject NC/ND and anything "editorial" or branded.
- Reject models of real cars, real arcade titles, logos and recognisable brands. Retexture or rename anything that comes close.
- Every asset gets a line in `assets/CREDITS.md`: source URL, author, licence, date, and what was changed.

### 4.2 Pipeline

- **Folder layout:** `assets/src/` holds the raw downloads (gitignored). `assets/build/` holds the processed output, which is committed and ships through Vite (`public/` or imports). Use LFS only with `lfs: true` in the publish workflow (Review note 11).
- **Textures:** convert to KTX2 (Basis UASTC for normals, ETC1S for albedo) with `toktx` or `gltf-transform`. Load them with `KTX2Loader`. Pack ORM: R = AO, G = roughness, B = metalness.
- **Models:** glTF 2.0. Run `gltf-transform optimize` (meshopt compression, texture compression, dedupe, instancing). Load them with `GLTFLoader` + `MeshoptDecoder`.
- **HDRIs:** 1k–2k `.hdr` → PMREM, used only for specular and ambient reflections (`envMap` sampling in the custom shader). The sky stays procedural, so the moods and the synthwave sun keep working.
  - Pick one HDRI per mood family (night city, sunset, overcast) and tint it by mood.
- **Budget:** aim for under 60 MB total download at the default preset, and lazy-load interior assets.

### 4.3 Integration into the custom shaders

The world uses a custom `M()` material, not `MeshStandardMaterial`. Extend `M()` with:
- an `orm` map (with uniforms `uAOMap`, `uRoughMap`, `uMetalMap`) and a proper tangent-space normal map (already supported: `uNMap`);
- an optional `envMap` (PMREM) that replaces the `hazeCol()` environment term when present;
- a glTF adapter that maps `MeshStandardMaterial` parameters from loaded models onto `M({...})`, so imported props get the same lights, shadows, wetness and fog.

Keep the procedural generators as a fallback, chosen with a `?assets=0` flag or when loading fails.

### 4.4 Steps (biggest visible gain first)

- [ ] **3.1 Pipeline scaffold.** Folders, `.gitignore`, `CREDITS.md`, a processing script (`npm run assets`), and loaders with the `?assets=0` fallback.
  _Sonnet 5.5 · medium_ · Done when: one test texture goes from download to KTX2 to on screen, and `?assets=0` still matches the goldens.
- [ ] **3.2 Extend `M()`.** ORM map, `envMap` and the glTF adapter (§4.3).
  _Opus 5.5 · xhigh_ · Done when: an imported test prop gets the world's lights, shadows, wetness and fog, and nothing else changes.
- [ ] **3.3 Ground materials.** Asphalt, sidewalk, sand, boardwalk planks, stucco, concrete, carpet, bathroom tile and bar wood (ambientCG / Poly Haven).
  _Sonnet 5.5 · medium_ · Done when: the 100% crops improve and `CREDITS.md` is updated.
- [ ] **3.4 Environment reflections.** Night-city and sunset HDRIs for car paint, glass, chrome and wet surfaces.
  _Opus 5.5 · medium_ · Done when: every mood still reads correctly and the seam test passes.
- [ ] **3.5 Palms.** A CC0 palm model with alpha-card fronds, plus wind vertex animation (integer cycles).
  _Sonnet 5.5 · high_ · Done when: the seam test passes with wind on and the draw-call budget holds.
- [ ] **3.6 Cars.** Stylised CC0 80s-style coupes and sedans (no real makes), with emissive head and tail lights wired to the light registry.
  _Sonnet 5.5 · high_ · Done when: the cars light their surroundings and no real make is recognisable.
- [ ] **3.7 Interior hero props.** Arcade cabinets (invented marquees), jukebox, bar stools, bed, lamps, CRT TV and ceiling fan, lazy-loaded.
  _Sonnet 5.5 · high_ · Done when: the interiors load lazily and the rain-indoors test passes.
- [ ] **3.8 Neon tube thickness.** Keep the procedural tubes and signs (they are the style). Optionally add a fake glass/tube shader for thickness.
  _Opus 5.5 · medium_ · Done when: it can be turned off and the bloom is NaN-clean.
- [ ] **3.9 Phase 3 sign-off.** The contact sheet clearly improves at 100% crops, the load and frame budgets hold, `CREDITS.md` is complete, and the loops pass the seam test.
  _Sonnet 5.5 · medium_ · Done when: the full §6 checklist passes. **Phase 3 done.**

---

## 5. Phase 4 — Publishing

- [ ] **4.1 Publish v4 on the site.** Push, watch the Actions run, and check the live world. Keep the asset budget within GitHub Pages' limits. If D1 = yes, also publish the single-file "lite" build as a Claude artifact.
  _Sonnet 5.5 · low_ · Done when: the live site serves v4 and the Enter / back-link round trip works.
- [ ] **4.2 Video export (only if D6 = yes; otherwise check it off as "skipped per D6").** WebCodecs → MP4 next to the PNG frames, keeping loop-exact frames.
  _Opus 5.5 · high_ · Done when: a 2 s loop exports to MP4 and plays seamlessly on repeat.

---

## 6. Testing checklist (every milestone; not steps)

- Load: zero page errors or warnings (`tests/errs.py`).
- Shots: 15 × sunset/night/rain at 1080p, 4 samples, diffed against `tests/golden/`. Spot checks for noir/dawn/heat/VHS (`harness.py shots`, `extras`).
- Draw stats: draw calls and triangles for load and the same 15 × 3 shots, live (TAA off) and export, match `tests/golden/stats.json` (`npm run stats`, or `tests/stats.py diff`). A refactor must match exactly. A step that changes geometry or culling on purpose (for example 2.5 instancing) records the new numbers under the step, then re-captures with `tests/stats.py capture`.
- Seam: frame `t=0` equals `t=1`, and the last→first step is no larger than a normal step, with camera moves, weather and motion blur on (`harness.py seam`).
- Rain indoors: rain is only visible through openings in the hotel, arcade, bar and room (`harness.py rain`; turn volumetrics and SSR off for this test).
- Export: a 2 s loop at 1080p gives 48 frames, named `frame_00000.png` …, plus `loop_info.txt` (`harness.py export`).
- UI and hooks: controls, shots, input, copy/paste, exports and live frames match `tests/golden/ui.json` (`npm run ui`, or `tests/ui.py diff`). A step that changes any of these on purpose re-captures with `tests/ui.py capture`.
- NaN guard: capture each export sub-frame once per milestone (the `tests/dbgsub.py` pattern). The NaN → black-rectangle bloom bug came from `pow()` with a slightly negative base, so always use `omc()`.
- Perf: real-GPU numbers per preset (`npm run perf`), recorded in `PERF.md`.
- Contact sheet regenerated (`tests/sheet.py`).
