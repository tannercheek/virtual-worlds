# PLAN — Liminal Town

> The build order, broken into small steps that can each be tested.
> **Claude works on the first step that isn't marked Done, one step at a time.** See `CLAUDE.md` → "How to work a step".

## How the checkboxes work

Every step ends with four boxes:

- **Built:** Claude ticks this when the code for the step is written.
- **Tests pass:** Claude ticks this when every listed test passes (`npm run check` plus anything step-specific) **and** Claude has looked at the screenshots it generated.
- **Owner checked:** ticked **only after the owner says so** in chat. Claude never ticks this on its own.
- **Done:** ticked when the three boxes above are ticked. Then Claude commits, and the next step can start.

The "Your check" list is written for the owner: plain steps, about 5–10 minutes each.

---

## Progress

- [x] Phase 0: Project setup
- [ ] Phase 1: Port the prototype (milestone: it looks the same)
- [ ] Phase 2: Foundations for a bigger town
- [ ] Phase 3: Atmosphere upgrades
- [ ] Phase 4: The areas
- [ ] Phase 5: Finish and ship
- [ ] Phase 6: Later (optional extras)

---

## Phase 0: Project setup

### 0.1 Scaffold the project
**Goal:** an empty app that runs, with the testing tools in place.
**Build:**
- Vite + TypeScript (strict) + three `0.187.0`, all versions pinned exactly (SPEC §4). Add `@fontsource/archivo`.
- Folder skeleton from SPEC §5. Add `.gitignore` (node_modules, `exports/`, `tests/artifacts/`).
- Scripts: `dev`, `build`, `typecheck`, `test`, `e2e`, `check`, `shots`.
- Playwright config using Chromium with the swiftshader flags from SPEC §11.
- A page showing the empty viewport and rail with the title "Liminal Town".
- A short `README.md`: how to install, run and test.
- `git init` with a first commit, if the folder isn't already a repo.

**Claude's tests:**
- `npm run typecheck` passes, `npm test` passes one placeholder unit test, `npm run e2e` loads the page with zero console errors.

**Your check:**
1. In the project folder, run `npm install`, then `npm run dev`.
2. Open the address it prints (usually http://localhost:5173) in Chrome.
3. You should see a dark page with an empty viewport and a right-hand panel titled "Liminal Town".

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 0.2 Local file bridge
**Goal:** the app can save files into the project folder, which exports and presets need.
**Build:**
- *(Replaced in step 1.4 by saving to a folder the owner picks, SPEC §13 D16. Kept here as a record.)*
- `server/local-io.ts` Vite plugin with the API in SPEC §6.12, except the loop-export endpoints, which come in step 1.10 (SPEC §13, D11). Writes are allowed only inside `exports/` and `presets/`, with names sanitised.
- `presets/shots.json` (empty list) and `presets/moods/` created if missing.
- A tiny client wrapper `src/engine/io.ts` with typed functions for each endpoint.

**Claude's tests:**
- Unit: the path sanitiser rejects `..`, absolute paths, odd characters and paths outside the two folders.
- e2e: `PUT /api/presets/shots` then `GET` returns the same JSON. `POST /api/export/still` writes a file that exists on disk.

**Your check:**
1. Nothing to look at yet. Confirm that `presets/` now exists in the project folder with an empty `shots.json`.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

---

## Phase 1: Port the prototype

Milestone: the new app renders the downtown block and the diner so that it's **indistinguishable from `reference/prototype.html`**, runs on the Virtual Worlds site, and can export stills and loops as downloads.

### 1.1 Renderer and post pass
**Goal:** the low-res render pipeline from the prototype.
**Build:**
- `engine/renderer.ts`: low-res render target, canvas at render size, integer-friendly fit, resolution options 216/270/360/540 (SPEC §3).
- `engine/post.ts`: contrast, brightness, saturation, vignette, grain, 4×4 Bayer dither and quantise, ported from the prototype. Add `lift` as a uniform (default 0, UI comes in Phase 3).
- Global settings from SPEC §6.1. A test scene: sky gradient plus one grey cube.

**Claude's tests:**
- e2e: canvas pixel size equals the chosen render size for all four options. No console errors.
- e2e: with `bits` = 3, a horizontal gradient contains only colour values from the 8-level set.

**Your check:**
1. Open the app. You should see a dark gradient and a grey cube, chunky and pixelated, filling the viewport.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 1.2 Loop clock, periodic noise, seeded randomness
**Goal:** the maths that guarantees seamless loops (SPEC §6.2).
**Build:**
- `engine/clock.ts`: `frameCount(L, fps)`, `t01(frame, N)`, `cycles(L, rate)`, `pnoise(t01, cycles, seed)`, `mulberry32(seed)`, `hash1`.
- The main loop: preview time advances in real time, but rendering only ever receives `t01` and `frame`.

**Claude's tests:**
- Unit: `pnoise(0) === pnoise(1)` for 1,000 random cycle/seed pairs. `cycles` is an integer ≥ 1. `L × fps` is an integer for every allowed L (2–20, step 0.5) and fps (24, 30). The same seed gives the same RNG sequence.
- Unit: a guard test scans `src/engine` and `src/world` and fails if `Math.random`, `Date.now` or `performance.now` appear (allowed only in `main.ts` for preview timing and in `export.ts` for timestamps).

**Your check:**
1. Nothing visual. Just confirm Claude reports all tests green.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 1.3 PSX material and procedural textures
**Goal:** the material and textures that make everything look PS1.
**Build:**
- `engine/psx-material.ts` and `engine/shaders/*.glsl`, ported from the prototype's VS/FS (SPEC §6.3), including the lit-window path.
- `world/textures/`: the PixelBuffer class and every texture recipe from the prototype, plus override loading from `assets/textures/`.
- Test scene: a few textured boxes and a ground plane (brick, asphalt, concrete, windows).

**Claude's tests:**
- e2e: the test scene renders with no shader errors. Changing `snap` and `affine` changes the image. With `snap` and `affine` at 0, two renders are identical.
- Unit: each texture recipe produces the same pixel hash every run (determinism).

**Your check:**
1. Open the app. The boxes should have brick, concrete and window textures with chunky pixels.
2. Ask Claude for the "wobble on vs off" screenshot pair in `tests/artifacts/`. They should look slightly different.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 1.4 Publish on GitHub Pages and save as downloads
**Goal:** the app runs on the Virtual Worlds site (GitHub Pages) as well as with `npm run dev`, in Safari, Chrome and Edge, and saves as plain downloads instead of through the local server (SPEC §4.1, §6.11, §6.12; §13 D15, D17, D18).

*Changed at the owner's first check: the folder picker did nothing when Downloads was picked, and the site stayed black in Safari. Saving became plain downloads (D18), and the renderer no longer relies on a Chrome-only way of watching the screen size.*
**Build:**
- Build for a subfolder: `base: './'` in `vite.config.ts`, so the built app works at `worlds/liminal-town/` on the site. Add `npm run preview`, which builds the whole site the same way and opens it locally.
- Publish workflow at the virtual-worlds repo root, `.github/workflows/pages.yml`, plus `scripts/build-site.mjs`, which every world shares (SPEC §4.1). On every push to `main` it copies plain worlds as they are, and installs, checks (`typecheck`, `test`) and builds any world folder with a `package.json`, publishing its built files in place of its source. If a check fails nothing is published, so the live site keeps the last good version. Pin the action versions.
- `engine/names.ts` (the safe-name rule), `engine/download.ts` (hand a file to the browser as a download) and `engine/png-text.ts` (store a still's settings inside its PNG).
- `engine/io.ts` keeps its typed functions: shots and moods in browser storage, Back up / Restore as one `.json`, stills as one PNG download (SPEC §6.11, §6.12). There is no server.
- Renderer: watch the view's size in a way Safari supports too.
- Built-in shots and moods ship inside the app, read from the project's `presets/` at build time.
- Remove `server/` (`local-io.ts`, `safe-path.ts`, `storage.ts`), the Vite plugin, `LIMINAL_DATA_ROOT` and their tests. Move the name rules and their unit tests to the browser side.
- Rail: a "Saving" section saying files go to Downloads, with "Back up" and "Restore…" buttons for the owner's shots and moods.
- Back link: load the portal's `shared/world-kit.js` on the site, so the "Worlds" link to the map shows at top left. It must not cause console errors under `npm run dev`.
- Update both READMEs: Liminal Town (running, saving, publishing) and the portal (the Pages source is now GitHub Actions, and a world may have a build step).
- One-time setting, changed by Claude once the owner approves it: the repo's Settings → Pages → Source → "GitHub Actions".

**Claude's tests:**
- Unit: the name rules (moved from the server tests). Built-in shots and moods load with no folder chosen.
- Unit: settings stored in a PNG read back exactly, with a correct checksum, and the picture's bytes are otherwise unchanged.
- e2e (Playwright catches the downloads): a still downloads as one PNG that still opens and carries its settings; shots and moods survive a reload; Back up then Restore in a fresh browser brings them across, the backup winning on the same id; a file that isn't a backup is refused with a message; names with `..` or odd characters are refused.
- e2e: with Safari's behaviour imitated (the screen-pixel size watcher refused), the picture still draws and follows the window.
- Build: the site assembled the same way as the workflow does it, served locally, loads both the map and `worlds/liminal-town/` with zero console errors.

**Your check:**
1. Run `npm run dev` and open http://localhost:5173 in Safari. You should see the test scene, and a "Saving" section in the side panel that says "To Downloads".
2. Click **Back up**. A file called `liminal-town-presets_<today>.json` should appear in your Downloads folder, and the panel should say "Downloaded …". (It holds no shots yet; those come in step 1.5.)
3. Click **Restore…** and pick that file. The panel should say "Restored 0 shots and 0 moods." Then delete the file.
4. When you're ready to push (or ask Claude to): on github.com, open the repo's **Actions** tab and wait for a green tick (a few minutes). Then open https://tannercheek.github.io/virtual-worlds/ in Safari, select Liminal Town and click Enter. You should see the same test scene (not a black screen), with a "Worlds" link at the top left that takes you back to the map. If it's still black, reload once: Safari may be showing the old version.

- [x] Built
- [x] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 1.5 Camera controls and saved shots
**Goal:** fly around and save camera positions.
**Build:**
- `engine/camera.ts`: drag to look, WASD, Q/E, Shift, arrows, wheel (SPEC §6.9). Keys are ignored while typing in an input.
- `ui/shots.ts`: shot buttons grouped by area. "Save this view" saves through `engine/io.ts` (SPEC §6.11). User shots can be renamed and deleted.
- Seed the project's `presets/shots.json` (the built-ins, bundled into the app) with the 7 prototype shots (`area: "downtown"`, `builtin: true`). Copy their positions and targets from the prototype, converted to yaw and pitch.

**Claude's tests:**
- e2e: clicking a shot sets the camera position, yaw, pitch and fov exactly. A saved view survives a page reload. Deleting a built-in hides it but keeps the record.
- Unit: target → yaw/pitch conversion matches the prototype's `aim()` for all 7 shots.

**Your check:**
1. Fly around the test scene with the mouse and WASD. Hold Shift to go faster.
2. Click "Save this view", reload the page and check your view is still in the list.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 1.6 Lights
**Goal:** the light registry with nearest-light selection (SPEC §6.4).
**Build:**
- `engine/lights.ts`: the registry, per-frame selection of 16 outdoor and 4 interior lights, uniform upload, and emissive links. Flicker functions use `pnoise` (ported from the prototype: lamp drop-outs, neon, interior tube, blinking signal, bulb).
- Test scene: three lamps on a ground plane, one of them flickering.

**Claude's tests:**
- Unit: selection returns the closest 16 by (distance − range), with ties broken by id. Results are stable for a fixed camera.
- e2e: the ground under a lamp is at least 3× brighter than the ground midway between two lamps.
- e2e seam test: frame at `t01=0` equals `t01=1` with flicker at maximum.

**Your check:**
1. Look at the test scene. You should see three pools of orange light with darker gaps, and one lamp occasionally dimming.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 1.7 World kit, downtown and the diner (parity)
**Goal:** rebuild the prototype's town in the new structure, so it looks the same.
**Build:**
- `world/kit/`: `box`, `ground`, `quad`, `windows`, `gable`, `cyl`, `tree`, `wires`, `fence` (SPEC §6.13).
- `world/zones/downtown.ts` and `world/zones/diner.ts`: an exact port of the prototype's layout, buildings, props, lamps, power lines, signal, laundromat, lot, houses, tree lines, the diner interior, and all lights.
- `tests/golden/`: render the 7 prototype shots from `reference/prototype.html` with default settings and save them as golden images. Serve the prototype through the dev server, routing its CDN import of three to the local `node_modules/three/build/three.module.js` and `three.core.js`.

**Claude's tests:**
- **Parity:** the 7 shots in the new app versus golden have a mean absolute difference ≤ 3/255 per channel. Save side-by-side and difference images to `tests/artifacts/parity/`.
- Determinism: the same frame rendered twice is identical.

**Your check:**
1. Open `tests/artifacts/parity/` and compare a few side-by-side pairs. They should look the same.
2. In the app, click through the 7 shots and fly around the diner.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 1.8 Weather
**Goal:** rain, snow, glass drops, wet streets and snow cover (SPEC §6.5).
**Build:**
- `engine/weather.ts`: rain lines, snow points, the dry-volume registry (diner registered), glass shader for windows, plus `wet` and `snowCover` hooked into the PSX material.

**Claude's tests:**
- e2e seam test with rain 1, snow 1 and wind 1 across 3 shots.
- e2e **dry test:** camera inside the diner facing the back wall. The frame with rain 1 is identical to rain 0.
- Parity still holds for the 7 shots with weather off.
- Contact sheet `tests/artifacts/weather.png`: 3 shots × (clear, rain, snow).

**Your check:**
1. Look at `tests/artifacts/weather.png`.
2. Look at the "Diner booth in rain" frame on that sheet. Drops should sit on the glass and no rain should fall indoors. (You'll get the sliders to play with in the next step.)

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 1.9 Control panel, schema and moods
**Goal:** every slider from the prototype, driven by one schema, plus moods stored as files.
**Build:**
- `state/params.ts`: the schema from SPEC §6.10, excluding Phase 2 and 3 keys.
- `ui/panel.ts`, `ui/transport.ts`, `ui/toast.ts`, `ui/style.css`: the prototype's rail, sliders, colour pickers, transport bar, hint and keys (H, Space). Style per DESIGN §16.
- `state/moods.ts` + the project's `presets/moods/*.json` (built-ins, bundled into the app): the 7 prototype moods (DESIGN §4.4 rows 1–7, ignoring `lift`, `mist` and glow until Phase 3). Add "Save as mood…" (an in-page dialog), delete for user moods, and Copy/Paste settings (SPEC §6.11).

**Claude's tests:**
- Unit: every schema entry has a label, group, range or options, and a default within range. Every mood file validates (known keys, in range).
- e2e: moving each slider changes the bound uniform. Applying a mood sets exactly its listed keys. Copy then paste round-trips every value.
- Parity: the default mood is still identical to golden.

**Your check:**
1. Play with every slider group. Switch between the 7 moods.
2. Save a mood of your own, reload, and confirm it's still in the list.
3. Press H to hide the panels and Space to pause.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 1.10 Export stills and loops
**Goal:** stills and seamless loops downloaded straight into Downloads (SPEC §6.12).
**Build:**
- `engine/export.ts`: integer nearest upscale to 1080 or 2160, PNG encode in the browser, progress bar, Cancel.
- Through `engine/io.ts`: one `.zip` (stored, not compressed) holding the loop folder's frames, `render.json` and `README.txt` with the Resolve steps (SPEC §3.1). Cancel downloads nothing.
- On completion, a toast shows the downloaded file's name.

**Claude's tests:**
- e2e (Playwright catches the download): export a 2 s, 24 fps, 1080p loop. The zip opens and holds one folder with 48 files named `frame_00000.png`…`frame_00047.png`, each 1920×1080, plus a valid `render.json` and `README.txt`.
- e2e seam: the decoded `frame_00000.png` equals a fresh 1080p render at `t01 = 1`.
- e2e: Cancel downloads nothing.
- Measure: frames per second exporting at 4K, and the zip's size for a 6 s 4K loop. Report both (target ≥ 4 fps). If the size is too much for Safari or Chrome to hold, stop and ask the owner before changing the approach.

**Your check:**
1. Pick "Diner booth" with the "Rain, late" mood. Export a 6 s loop at 4K, 24 fps.
2. In Downloads, double-click the new `.zip` to get the loop folder, and open it. In DaVinci Resolve, follow the steps in its `README.txt`. You should get one clip that loops with no visible jump when duplicated end to end.
3. Save a still and open it. The pixels should be perfectly crisp squares.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### ★ Milestone M1: Prototype parity
- [ ] The owner confirms the new app matches or beats the prototype and that the Resolve round-trip works.
- [ ] The owner chooses between the prototype and DESIGN for four wall details (SPEC §13, D14).

---

## Phase 2: Foundations for a bigger town

### 2.1 Static batching and performance HUD
**Goal:** keep the town fast as it grows.
**Build:**
- `engine/batch.ts`: merge static meshes per material per zone (SPEC §6.13).
- `ui/hud.ts`: F toggles a small HUD with fps, draw calls, triangles, and outdoor/interior lights in use.

**Claude's tests:**
- e2e: downtown draw calls from each built-in shot are under 400 (report before and after).
- Parity: still ≤ 3/255 against golden.

**Your check:**
1. Press F and fly around. The fps should stay smooth (near 60).

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 2.2 Town layout, roads and terrain
**Goal:** the full map from SPEC §9, with roads connecting empty area plots.
**Build:**
- `world/layout.ts`: the zone table (ids, bounds), road network (Main St/Route 9, Elm St, Lake Rd, Maple Ct), sidewalks in town, curbs, crosswalks, street-name signs, and intersections.
- Terrain: flat town plus gentle hills outside, flattened near roads and zones. The ground fill plane extends to ±1000 m.
- Every empty zone gets a placeholder marker (a low grey slab with the zone name on a sign) so the map can be explored.
- Forest filler: seeded pines everywhere not in a zone or on a road (density tuned for performance).
- A debug "map" camera (top-down orthographic) for screenshots only.

**Claude's tests:**
- Unit: no zone overlaps another, every zone touches a road, roads are continuous, and everything is inside ±450 m.
- e2e: the top-down map screenshot is saved to `tests/artifacts/map.png`. Downtown parity is still within tolerance, or retire the goldens (with the owner's OK) if downtown intentionally changes from here on.
- Performance: draw calls under 400 from a high view over the forest.

**Your check:**
1. Look at `tests/artifacts/map.png`. Does the layout feel right?
2. In the app, fly from downtown out along each road. The town should fade into forest and fog.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 2.3 Model import pipeline (and downloading packs)
**Goal:** CC0 model packs can be dropped in and look like they belong (SPEC §6.14, §10).
**Before starting:** the owner downloads the **Priority 1** packs from SPEC §10 and unzips them into the listed folders. Claude then lists what it finds.
**Build:**
- `world/assets/loader.ts`: GLB/glTF, OBJ and FBX loaders, recursive search, PSX conversion (material swap, nearest filtering, texture downscale unless `palette`, per-pack grade, edge tessellation at 1.5 m, scale).
- `world/assets/manifest.ts`: start with cars (3–5 models), a few furniture items and nature items, each with a procedural fallback.
- `npm run assets:report` generates `assets/ASSETS.md`.
- Swap the downtown parked car to use the manifest (the procedural car stays as fallback).

**Claude's tests:**
- Unit: tessellation leaves no edge over 1.5 m. The manifest validates (every entry has a fallback).
- e2e: with `assets/models` temporarily renamed, the app boots, uses fallbacks, logs one warning per missing pack, and shows zero errors.
- Contact sheet `tests/artifacts/models.png`: each imported model next to its fallback, under the default mood.

**Your check:**
1. Look at `tests/artifacts/models.png`. Do the imported cars and furniture look like they belong in the town (not too bright or toy-like)?
2. Open `assets/ASSETS.md` and check it lists what's used.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 2.4 Props library and prop gallery
**Goal:** all the street furniture from DESIGN §8 and §14, each with a procedural version.
**Build:**
- `world/props/`: hydrant, bins, newspaper boxes, mailbox, benches, bus shelter, phone booth/payphone, cones, barriers, dumpster, utility box, manhole and drain (flat), parking meter, fire escape, AC unit, downpipe, vent, satellite dish, fences (chain-link, picket, wood), hedge, mailbox post, basketball hoop, playground set, picnic table, gazebo, flagpole, bleachers, goalposts, gas pumps and canopy, ice machine, vending machine, globe lamp, cobra lamp, porch light, signs (street, stop, no parking), shopping cart, water tower, and generic interior items (desk, chair, bed, dresser, CRT TV, CRT monitor and PC, keyboard, mug, lamp, books, radiator, curtains, picture frame). Use models from the manifest where available.
- A "Prop gallery" debug area far outside the town: every prop on a grid under neutral light, with a built-in shot.

**Claude's tests:**
- Unit: every prop builder is deterministic for a given seed, and every prop's footprint is within its declared size.
- e2e: the gallery renders with no errors. Screenshots go to `tests/artifacts/props-*.png`.

**Your check:**
1. Open the "Prop gallery" shot and look over everything. Tell Claude anything that looks wrong, too clean or out of place.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 2.5 Clutter and decals (the "more detail" pass)
**Goal:** layered surface detail with a Clutter slider (DESIGN §8).
**Build:**
- `world/decals/`: cracks, oil stains, puddles (shown only when `wet > 0`, reflective via the wet path), leaves, litter, weeds (alpha quads at wall bases and fences), faded posters, wall stains, manholes and drains.
- Scatter rules per zone, seeded and scaled by `clutter` (new schema key, Phase 2).
- Apply to downtown: add the DESIGN §14 downtown extras (bus shelter, phone booth, storm drains, fire escape, posters, shopping cart, gutter leaves).

**Claude's tests:**
- Unit: scatter output is identical for the same seed and clutter value. At clutter 0 there are no decals.
- e2e: no z-fighting. Two renders 1 frame apart with the camera unchanged and wind 0 are identical (catches flicker from coplanar decals).
- Contact sheet `tests/artifacts/clutter.png`: 3 downtown shots at clutter 0, 0.6 and 1.

**Your check:**
1. Compare the downtown shots against the prototype renders in `reference/approved-renders/`. Is it the "slightly more detail" you wanted, not too busy?

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### ★ Milestone M2: Foundations
- [ ] The owner confirms: the map makes sense, models fit the style, and downtown has the right level of detail.

---

## Phase 3: Atmosphere upgrades

### 3.1 Ground mist and black lift
**Build:** the `mist` and `mistHeight` fog term (SPEC §6.7) in every shader that fogs, plus the `lift` UI control. Update built-in moods with their `lift` and `mist` values (DESIGN §4.4).
**Claude's tests:** mist 0 and lift 0 match the previous render exactly. Seam test with mist 1. Contact sheet `tests/artifacts/mist.png`.
**Your check:**
1. Try "White fog" on "Down the road", and drag Ground mist and Black lift.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 3.2 Sky: horizon glow and silhouettes
**Build:** `engine/sky.ts` with horizon glow (`horizonColor`, `horizonGlow`, `glowDir` per area), silhouette rings (mountains to the north, treelines all round), the water tower and the radio mast with a blinking beacon (integer cycles).
**Claude's tests:** seam test including the beacon. Glow 0 matches the old sky. Screenshots looking north and south go to `tests/artifacts/sky-*.png`.
**Your check:**
1. Look toward the lake area (north). There should be mountain shapes in the fog, and the water tower above the trees.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 3.3 Water
**Build:** `engine/water.ts` (SPEC §6.8). Use it for the lake surface (placeholder shoreline for now) and a test pond, with loop-safe ripples and rain rings.
**Claude's tests:** seam test with rain 1 over water. Water stays dark at night (no blown highlights). Screenshots of the water in 3 moods.
**Your check:**
1. Look at the water screenshots. Does it read as still, dark water with reflected light?

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 3.4 Reference moods
**Build:** add `purple-haze`, `cold-snow`, `amber-dusk-rain` and `warm-window` (DESIGN §4.4). Generate a comparison sheet that places each reference image next to the closest current render.
**Claude's tests:** all moods validate. The sheet is saved to `tests/artifacts/moods-vs-refs.png`.
**Your check:**
1. Look at the comparison sheet. Is each new mood close enough to its reference? Ask Claude for tweaks.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### ★ Milestone M3: Atmosphere
- [ ] The owner confirms the moods and atmosphere tools are where they want them.

---

## Phase 4: The areas

Every area step follows the same recipe:

1. Build the zone per DESIGN §14: layout, buildings, props, clutter, lights, any interior (with dry volume and glass), and models from the manifest where they fit.
2. Add its **three must-have shots** as built-ins (`area` set), plus any extra good angles found while building.
3. **Claude's tests (every area):** the zone stays inside its bounds (unit), every new shot renders with zero errors in 4 moods (`sodium-night`, `white-fog`, `rain-late`, `cold-snow`), seam test on the hero shot with rain and wind, under 400 draw calls from every shot, and a contact sheet `tests/artifacts/<zone>.png` (shots × moods).
4. **Your check (every area):** open each new shot, try a few moods and weathers, export one still, and tell Claude what feels off.

### 4.1 Downtown, completed
Fill the remaining downtown plots to the zone bounds (more shops, a closed bank-style building with no name, a church-like hall without symbols, back alleys). Optional: make the laundromat a real walk-in interior if the owner wants it.
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.2 Gas station
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.3 Motel and motel room
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.4 Apartment blocks and apartment interior
Hero framings follow refs 1 and 4. The CRT shows a generic glow only (DESIGN §9).
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.5 Park
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.6 Suburbs and Maple Ct
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.7 School
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.8 Forest and trail
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 4.9 Lakeside overlook
Hero framing follows ref 2. The optional lone figure is added here (DESIGN §11), off by default, with a per-shot toggle.
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### ★ Milestone M4: The whole town
- [ ] The owner confirms all nine areas meet their briefs.

---

## Phase 5: Finish and ship

### 5.1 Shot browser with thumbnails
**Build:** an area dropdown with a thumbnail grid of shots (thumbnails rendered on demand and kept in the browser's storage), shot rename, reorder, and a per-shot default mood.
**Claude's tests:** thumbnails regenerate when a shot changes. Every built-in shot has a thumbnail.
**Your check:**
1. Browse areas by thumbnail and open a few shots.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 5.2 Performance and export speed
**Build:** profile the worst shots. Reduce draw calls, triangles and shader cost until every SPEC §8 target is met.
**Claude's tests:** a report table (shot → fps, draw calls, triangles) saved to `tests/artifacts/perf.md`. 4K export speed is at least 4 frames per second.
**Your check:**
1. Fly around the whole town on your machine. Is it smooth everywhere?

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 5.3 Resolve and YouTube round trip (led by the owner)
**Build:** nothing new unless problems appear.
**Your check:**
1. Export three 4K loops (one interior, one rain, one snow).
2. Build a short Resolve timeline with overlays, upload it to YouTube as unlisted, and check the crisp pixels survive at 4K and 1080p playback.
3. Report anything off (colour shift, softness, a seam).

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 5.4 README and docs refresh
**Build:** a complete README (install, run, shots, moods, export, Resolve steps, adding packs). Update SPEC, DESIGN and the decision log to match what was actually built.
- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### ★ Milestone M5: Version 1 complete
- [ ] SPEC §12 acceptance criteria all met.

---

## Phase 6: Later (optional, only if the owner asks)

Each of these becomes a full step (Build, Claude's tests, Your check) when the owner picks it.

- [ ] 6.1 Also export a ProRes `.mov` via `ffmpeg` when it's installed.
- [ ] 6.2 Lightning flashes at fixed loop times (loop-safe).
- [ ] 6.3 Loop-safe handheld camera sway.
- [ ] 6.4 "Animation step" for choppy PS1-style motion (N must divide evenly).
- [ ] 6.5 Extra interiors: laundromat, gas station store, school hallway.
- [ ] 6.6 Top-down map with click-to-teleport.
