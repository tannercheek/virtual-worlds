# PLAN — Liminal Town

> The build order, broken into small steps that can each be tested.
> **Claude works on the first step that isn't marked Done, one step at a time.** See `CLAUDE.md` → "How to work a step".

## Starting a step in a new chat

Open a new chat from the `virtual-worlds` folder. Set the model and effort to the step's **Suggested** line, then paste this:

```
We're building Liminal Town, in worlds/liminal-town/ of my virtual-worlds repo.

Read worlds/liminal-town/CLAUDE.md, then PLAN.md, and work on the first step that isn't marked Done. Follow "How to work a step" in CLAUDE.md exactly, and read the SPEC and DESIGN sections the step points to.

Before you start, tell me in two lines which step it is and what it will build. If the step's "Suggested" model isn't the one you're running on, say so in one line, then carry on.

When the step is built and tested, report as CLAUDE.md asks, then stop and wait for my check.

```

**Suggested model and effort.** Every step not yet done has a **Suggested** line. **Opus 5.5** is for steps where the look has to be judged by eye, or the code is hard to get right: shaders, export, layout, new areas. **Sonnet 5.5** is for smaller, well-defined code and docs. Effort: **medium** for small steps, **high** for most, **xhigh** for the biggest or trickiest. A milestone is your own check, so it needs no model unless it leads to changes.

## How the checkboxes work

Every step ends with four boxes:

- **Built:** Claude ticks this when the code for the step is written.
- **Tests pass:** Claude ticks this when the quick checks and the browser tests for what changed pass (CLAUDE.md step 4; the full `npm run check` is for milestones) **and** Claude has looked at the screenshots it generated.
- **Owner checked:** ticked **only after the owner says so** in chat. Claude never ticks this on its own.
- **Done:** ticked when the three boxes above are ticked. Then the next step can start. Claude never commits: you commit when you choose.

The "Your check" list is written for the owner: plain steps, about 5–10 minutes each.

---

## Progress

- [x] Phase 0: Project setup
- [x] Phase 1: Port the prototype (milestone: it looks the same)
- [x] Phase 2: Foundations for a bigger town
- [x] Phase 3: Atmosphere upgrades
- [x] Phase 4: The areas
- [x] Phase 5: Finish and ship
- [x] Phase 6: Holidays (first, for this week's Christmas videos)
- [ ] Phase 7: More extras, simplest first
- [ ] Phase 8: More holidays (after Phase 7)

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

- _(Replaced in step 1.4 by saving to a folder the owner picks, SPEC §13 D16. Kept here as a record.)_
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

_Changed at the owner's first check: the folder picker did nothing when Downloads was picked, and the site stayed black in Safari. Saving became plain downloads (D18), and the renderer no longer relies on a Chrome-only way of watching the screen size._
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
- [x] Owner checked
- [x] **Done**

### 1.5 Camera controls and saved shots

**Goal:** fly around and save camera positions.
**Build:**

- `engine/camera.ts`: drag to look, WASD, Q/E, Shift, arrows, wheel (SPEC §6.9). Keys are ignored while typing in an input.
- `ui/shots.ts`: shot buttons grouped by area. "Save this view" saves through `engine/io.ts` (SPEC §6.11). User shots can be renamed and deleted.
- Seed the project's `presets/shots.json` (the built-ins, bundled into the app) with the 7 prototype shots (`area: "downtown"`, `builtin: true`). Copy their positions and targets from the prototype, converted to yaw and pitch.
- Hidden built-ins are kept with the owner's shots and travel in a backup. "Show N hidden" brings them back. A hint line at the bottom of the viewport lists the controls.

**Claude's tests:**

- e2e: clicking a shot sets the camera position, yaw, pitch and fov exactly. A saved view survives a page reload. Deleting a built-in hides it but keeps the record.
- Unit: target → yaw/pitch conversion matches the prototype's `aim()` for all 7 shots.

**Your check:**

1. Fly around the test scene with the mouse and WASD. Hold Shift to go faster.
2. Click "Save this view", reload the page and check your view is still in the list.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 1.10 Export stills and loops

**Suggested:** Opus 5.5 · high effort (zip writing, memory limits in Safari and Chrome, and exact seam checks on decoded frames)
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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### ★ Milestone M1: Prototype parity

- [x] The owner confirms the new app matches or beats the prototype and that the Resolve round-trip works.
- [x] The owner chooses between the prototype and DESIGN for four wall details (SPEC §13, D14).

---

## Phase 2: Foundations for a bigger town

### 2.1 Static batching and performance HUD

**Suggested:** Sonnet 5.5 · high effort (merging meshes must keep the picture identical)
**Goal:** keep the town fast as it grows.
**Build:**

- `engine/batch.ts`: merge static meshes per material per zone (SPEC §6.13).
- `ui/hud.ts`: F toggles a small HUD with fps, draw calls, triangles, and outdoor/interior lights in use.

**Claude's tests:**

- e2e: downtown draw calls from each built-in shot are under 400 (report before and after).
- Parity: still ≤ 3/255 against golden.

**Your check:**

1. Press F and fly around. The fps should stay smooth (near 60).

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 2.2 Town layout, roads and terrain

**Suggested:** Opus 5.5 · xhigh effort (the whole map, roads and terrain: the biggest design step)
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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 2.3 Model import pipeline (and downloading packs)

**Suggested:** Opus 5.5 · high effort (three loaders and making outside models match the PSX look)
**Goal:** CC0 model packs can be dropped in and look like they belong (SPEC §6.14, §10).
**Before starting:** the owner downloads the **Priority 1** packs from SPEC §10 and unzips them into the listed folders. Claude then lists what it finds.

_Split at the owner's request: the models are first checked by eye in a "Model check" area outside the town, and the downtown car is swapped only once the owner approves the look (SPEC §13, D29)._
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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 2.4 Props library and prop gallery

**Suggested:** Opus 5.5 · high effort (about 60 props, each needing to look right)
**Goal:** all the street furniture from DESIGN §8 and §14, each with a procedural version.
**Build:**

- `world/props/`: hydrant, bins, newspaper boxes, mailbox, benches, bus shelter, phone booth/payphone, cones, barriers, dumpster, utility box, manhole and drain (flat), parking meter, fire escape, AC unit, downpipe, vent, satellite dish, fences (chain-link, picket, wood), hedge, mailbox post, basketball hoop, playground set, picnic table, gazebo, flagpole, bleachers, goalposts, gas pumps and canopy, ice machine, vending machine, globe lamp, cobra lamp, porch light, signs (street, stop, no parking), shopping cart, water tower, and generic interior items (desk, chair, bed, dresser, CRT TV, CRT monitor and PC, keyboard, mug, lamp, books, radiator, curtains, picture frame). Use models from the manifest where available.
- A "Prop gallery" debug area far outside the town: every prop on a grid under neutral light, with a built-in shot.

**Claude's tests:**

- Unit: every prop builder is deterministic for a given seed, and every prop's footprint is within its declared size.
- e2e: the gallery renders with no errors. Screenshots go to `tests/artifacts/props-*.png`.

**Your check:**

1. Open the "Prop gallery" shot and look over everything. Tell Claude anything that looks wrong, too clean or out of place.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 2.5 Clutter and decals (the "more detail" pass)

**Suggested:** Opus 5.5 · high effort (layered detail without flicker, judged against the references)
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

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### ★ Milestone M2: Foundations

- [x] The owner confirms: the map makes sense, models fit the style, and downtown has the right level of detail.

---

## Phase 3: Atmosphere upgrades

### 3.1 Ground mist and black lift

**Suggested:** Sonnet 5.5 · medium effort (one fog term and one slider)
**Build:** the `mist` and `mistHeight` fog term (SPEC §6.7) in every shader that fogs, plus the `lift` UI control. Update built-in moods with their `lift` and `mist` values (DESIGN §4.4).
**Claude's tests:** mist 0 and lift 0 match the previous render exactly. Seam test with mist 1. Contact sheet `tests/artifacts/mist.png`.
**Your check:**

1. Try "White fog" on "Down the road", and drag Ground mist and Black lift.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 3.2 Sky: horizon glow and silhouettes

**Suggested:** Opus 5.5 · high effort (sky shader and silhouettes, judged by eye)
**Build:** `engine/sky.ts` with horizon glow (`horizonColor`, `horizonGlow`, `glowDir` per area), silhouette rings (mountains to the north, treelines all round), the water tower and the radio mast with a blinking beacon (integer cycles).
**Claude's tests:** seam test including the beacon. Glow 0 matches the old sky. Screenshots looking north and south go to `tests/artifacts/sky-*.png`.
**Your check:**

1. Look toward the lake area (north). There should be mountain shapes in the fog, and the water tower above the trees.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 3.3 Water

**Suggested:** Opus 5.5 · high effort (a new water shader that must loop)
**Build:** `engine/water.ts` (SPEC §6.8). Use it for the lake surface (placeholder shoreline for now) and a test pond, with loop-safe ripples and rain rings.
**Claude's tests:** seam test with rain 1 over water. Water stays dark at night (no blown highlights). Screenshots of the water in 3 moods.
**Your check:**

1. Look at the water screenshots. Does it read as still, dark water with reflected light?

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 3.4 Reference moods

**Suggested:** Opus 5.5 · high effort (matching moods to reference images)
**Build:** add `purple-haze`, `cold-snow`, `amber-dusk-rain` and `warm-window` (DESIGN §4.4). Generate a comparison sheet that places each reference image next to the closest current render.
**Claude's tests:** all moods validate. The sheet is saved to `tests/artifacts/moods-vs-refs.png`.
**Your check:**

1. Look at the comparison sheet. Is each new mood close enough to its reference? Ask Claude for tweaks.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### ★ Milestone M3: Atmosphere

- [x] The owner confirms the moods and atmosphere tools are where they want them.

---

## Phase 4: The areas

Every area step follows the same recipe, and each is a whole area judged by eye, so each suggests Opus 5.5 at high effort:

1. Build the zone per DESIGN §14: layout, buildings, props, clutter, lights, any interior (with dry volume and glass), and models from the manifest where they fit.
2. Add its **three must-have shots** as built-ins (`area` set), plus any extra good angles found while building.
3. **Claude's tests (every area):** the zone stays inside its bounds (unit), every new shot renders with zero errors in 4 moods (`sodium-night`, `white-fog`, `rain-late`, `cold-snow`), seam test on the hero shot with rain and wind, under 400 draw calls from every shot, and a contact sheet `tests/artifacts/<zone>.png` (shots × moods).
4. **Your check (every area):** open each new shot, try a few moods and weathers, export one still, and tell Claude what feels off.

### 4.1 Downtown, completed

**Suggested:** Opus 5.5 · high effort
Fill the remaining downtown plots to the zone bounds (more shops, a closed bank-style building with no name, a church-like hall without symbols, back alleys). Optional: make the laundromat a real walk-in interior if the owner wants it.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.2 Gas station

**Suggested:** Opus 5.5 · high effort

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.3 Motel and motel room

**Suggested:** Opus 5.5 · high effort

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.4 Apartment blocks and apartment interior

**Suggested:** Opus 5.5 · high effort
Hero framings follow refs 1 and 4. The CRT shows a generic glow only (DESIGN §9).

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.5 Park

**Suggested:** Opus 5.5 · high effort

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.6 Suburbs and Maple Ct

**Suggested:** Opus 5.5 · high effort

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.7 School

**Suggested:** Opus 5.5 · high effort

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.8 Forest and trail

**Suggested:** Opus 5.5 · high effort

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 4.9 Lakeside overlook

**Suggested:** Opus 5.5 · high effort
Hero framing follows ref 2. The optional lone figure is added here (DESIGN §11), off by default, with a per-shot toggle.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### ★ Milestone M4: The whole town

- [x] The owner confirms all nine areas meet their briefs.

---

## Phase 5: Finish and ship

### 5.1 Shot browser with thumbnails

**Suggested:** Sonnet 5.5 · high effort (interface work with storage)
**Build:** an area dropdown with a thumbnail grid of shots (thumbnails rendered on demand and kept in the browser's storage), shot rename, reorder, and a per-shot default mood.
**Claude's tests:** thumbnails regenerate when a shot changes. Every built-in shot has a thumbnail.
**Your check:**

1. Browse areas by thumbnail and open a few shots.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 5.2 Performance and export speed

**Suggested:** Opus 5.5 · xhigh effort (profiling and speeding up the whole town)
**Build:** profile the worst shots. Reduce draw calls, triangles and shader cost until every SPEC §8 target is met.
**Claude's tests:** a report table (shot → fps, draw calls, triangles) saved to `tests/artifacts/perf.md`. 4K export speed is at least 4 frames per second.
**Your check:**

1. Fly around the whole town on your machine. Is it smooth everywhere?

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 5.3 Resolve and YouTube round trip (led by the owner)

**Suggested:** Sonnet 5.5 · medium effort (only fixes, if your round trip finds problems)
**Build:** nothing new unless problems appear.
**Your check:**

1. Export three 4K loops (one interior, one rain, one snow).
2. Build a short Resolve timeline with overlays, upload it to YouTube as unlisted, and check the crisp pixels survive at 4K and 1080p playback.
3. Report anything off (colour shift, softness, a seam).

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 5.4 README and docs refresh

**Suggested:** Sonnet 5.5 · medium effort (writing docs)
**Build:** a complete README (install, run, shots, moods, export, Resolve steps, adding packs). Update SPEC, DESIGN and the decision log to match what was actually built.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### ★ Milestone M5: Version 1 complete

- [x] SPEC §12 acceptance criteria all met.

---

## Phase 6: Holidays

Added 2026-12-24 at the owner's request, ahead of everything else, so Christmas videos can be made this week. It's in steps so that 6.1 on its own is enough to film with. Step 6.1b (frame guides) isn't about holidays: the owner added it here so it's ready for the same videos.

The brief is DESIGN §18: **subtle, never tacky.** The town should look like a few people put a few things up and then left. A holiday is a new **Holiday** setting (Off / Christmas, room for more later). How much of it shows follows the **Clutter** slider, so one slider still sets how busy a shot is.

**The owner's answers (2026-12-24, D58):**

- Christmas only for now. Other holidays come after Phase 7 (Phase 8).
- At Clutter 0, Christmas still shows a few anchor pieces: when a holiday is on, there's always something to see.
- Coloured lights as well as warm white (Claude's call, as the owner asked): most strings are warm white, about one in three is coloured, and every area with strings has at least one coloured one, including among the anchors (DESIGN §18).
- The setting stays as set while shots and moods change, like Clutter. It's kept in stills, loops' `render.json` and copied settings.

### 6.1 Christmas outdoors (the setting, lights and street dressing)

**Suggested:** Opus 5.5 · high effort (a new setting across every area, judged by eye, with a light and draw-call budget to keep)
**Goal:** turn on Christmas and the town's streets, porches and storefronts carry a few quiet decorations, scaled by Clutter.
**Build:**

- New setting `holiday` (Detail group: Off / Christmas, default Off). It's never part of a mood or a shot. It's kept in copied settings, a still's PNG and `render.json`. The thumbnails stay at default (Off).
- `world/holiday/`: a seeded scatter per area in the style of step 2.5, where each piece has a **rank**. Anchors (rank 0) show whenever Christmas is on. The rest come in as Clutter goes up, and turning it up only adds pieces (D37's rule). With Holiday Off, nothing is built and the town is exactly as it is now.
- Pieces, all procedural and PSX-material (DESIGN §18 has the list and the limits): wreaths on some doors (the diner, the motel office, a few houses and apartment entrances), short **strings of bulbs** along a few eaves, porch rails and the diner's window, a garland with a bow on some downtown lamp posts, a small lit tree behind a few house and apartment windows (through the lit-window path), one string along the gas canopy's edge, and a dried-out tree left at the kerb on Maple Ct. Snow settles on them through `snowCover`.
- Strings are warm white or coloured, as DESIGN §18 sets out: about one in three coloured, at least one coloured string in each area that has strings, and one among the anchors.
- Bulbs are emissive, not lights, so they don't use up the 16 outdoor lights. Where a string is a shot's hero, it adds at most one weak light, in DESIGN §4.2's incandescent colour (`#ffc890`). A few bulbs on a string are dead. A few fade slowly, using `pnoise` with whole cycles, so the twinkle loops (DESIGN §13: nothing blinks fast).
- A new slider, **Holiday lights** (Lights group, 0–1.5, default 1), for the bulbs' brightness.
- Optional, if the owner has downloaded it before the step: the **Kenney Holiday Kit** (SPEC §10). Any model from it is shown beside its procedural version on the model-check sheet first, and swapped in only once the owner approves.

**Claude's tests:**

- Unit: with Holiday Off, the town's meshes and vertex counts are identical to before. The holiday scatter is identical for the same seed and Clutter. At Clutter 0 only rank-0 pieces exist. Raising Clutter only adds pieces. Every piece is inside its area's bounds and none sits in a road or a doorway.
- e2e: with Holiday Off, every built-in shot renders pixel-identical to before. Seam test on 3 shots with Christmas on, Clutter 1, wind 1 and snow 1. Under 400 draw calls from every built-in shot, and from the view high over the forest, with Christmas on and Clutter 1. Zero console errors.
- Contact sheet `tests/artifacts/holiday.png`: 6 street shots (Across the street, Under the lamp, VACANCY over the lot, End of the cul-de-sac, Playground from the ground, Canopy from across Route 9) × (Off, Christmas at Clutter 0, 0.6 and 1), in Sodium night and Cold snow.

**Your check:**

1. Open `tests/artifacts/holiday.png`. Is it quiet enough? Point out anything that feels tacky, too bright or too busy.
2. In the app, open **Detail** and set **Holiday** to **Christmas**. Open "Across the street", then move **Clutter** from 0 to 1. Decorations should only ever be added, never jump around.
3. Choose the **Cold snow** mood and open "End of the cul-de-sac". The wreaths and strings should carry a little snow.
4. Export a 6 s 1080p loop of any shot with bulbs in it, and check in Resolve that the slow fades loop with no jump.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 6.1b Frame guides for social posts

**Suggested:** Sonnet 5.5 · medium effort (small interface work)
**Goal:** faint lines over the picture show what a social crop would keep, so a shot can be lined up for it.
**Build:**

- A **Frame guide** menu in the transport bar, beside Play and the save buttons: Off (default), 9:16, 4:5, 1:1, 4:3. No 16:9, since the picture's own edge is that.
- The guide is thin, faint lines, centred, as tall as the picture, with nothing dimmed outside them. It must be visible over both a night shot and a snow shot.
- It's page markup over the canvas, never drawn into the picture, so stills, loops and thumbnails can't contain it.
- It isn't a setting: not in the settings schema, moods, shots, copied settings or `render.json`. It stays as chosen while shots and moods change. H hides it with the panels.
- It follows the picture when the window or the render resolution changes.
- README: a short section on the guide, and that vertical posts should be exported at 4K (a 9:16 crop of 3840 × 2160 is 1215 × 2160, against 608 × 1080 from a 1080p export).

**Claude's tests:**

- Unit: each shape's box has the right proportions, is centred, and fits inside the picture at every render size.
- e2e: each option shows a box of the right shape over the canvas, also after a window resize and a resolution change. Off and H hide it. It stays through a shot and a mood change. A saved still is identical with the guide on and off. Zero console errors.
- Screenshots `tests/artifacts/frame-guides.png`: the four shapes over one night shot and one snow shot.

**Your check:**

1. Open "Across the street" and choose each **Frame guide** in turn. Are the lines easy to see but not distracting?
2. With 9:16 on, click through a few shots. The guide should stay on and stay centred.
3. Save a still with the guide on and open it. There should be no lines in it.
4. Press **H**. The guide should disappear with the panels, and come back with them.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 6.2 Christmas indoors, and finishing touches

**Suggested:** Opus 5.5 · high effort (three interiors judged by eye, plus fixes from 6.1)
**Goal:** the interiors match the outside, and anything the owner flagged in 6.1 is fixed.
**Build:**

- Interiors, following the same rank and Clutter rule: a small tree with a string of bulbs in a diner corner and paper snowflakes on its glass; a tiny tabletop tree on the motel room's dresser; in the apartment, a short string of bulbs round the window and one card on the desk. Each interior keeps its **one** flickering practical (DESIGN §12): the new bulbs never flicker indoors.
- Fixes and tuning from the owner's 6.1 check.
- Optional, if the owner wants it: one built-in mood, **Christmas Eve** (snow falling, snow on the ground, a little warmer than Cold snow), made only from values the existing moods already use (DESIGN §4: no new hues).

**Claude's tests:**

- Unit: interior pieces stay inside their rooms' dry volumes. With Holiday Off, every interior is identical to before.
- e2e: Diner booth, From the bed through the curtains and CRT desk by the window render with zero errors with Christmas on. Seam test on Diner booth with Christmas on, rain 1 and Interior flicker 1. Draw calls still under 400 everywhere.
- Contact sheet `tests/artifacts/holiday-interiors.png`: the three interior shots × (Off, Christmas at Clutter 0.6 and 1).

**Your check:**

1. Open the sheet, then the three interior shots in the app with **Holiday** on **Christmas**. Do the rooms feel lived in, not decorated for a catalogue?
2. Export one 4K loop of the diner with Christmas on, to check the bulbs in the window survive Resolve and a YouTube upload as crisp pixels.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### ★ Milestone M6: Christmas

- [x] The owner has made at least one Christmas video with it and is happy with the look.

---

## Phase 7: More extras, simplest first

The earlier "Later" list plus the owner's new ideas (2026-12-24), in order of how hard they are to build: the smallest and safest first. The old numbers map like this: 6.1 ProRes → 7.6 (now last), 6.2 lightning → 7.3, 6.3 camera sway → 7.2, 6.4 animation step → 7.1, 6.5 extra interiors → 7.7–7.9, 6.6 map → 7.4, 6.7 better lone figure → 7.5.

Each step below is a sketch: Claude fills in its detail (tests, exact check) with the owner when the step starts, and records any decision in SPEC §13.

### 7.1 Animation step (choppy PS1-style motion)

**Suggested:** Sonnet 5.5 · medium effort (one setting that rounds time, plus seam tests)
**Goal:** an optional **Animation step** setting (Off, 2, 3, 4) that holds each frame of motion for that many frames, like PS1 games running at a low frame rate.
**Build:** rain, snow, sway, flicker and water read a time rounded down to the step. The loop's frame count must divide evenly by the step; the export says so and refuses otherwise.
**Claude's tests:** with Off, every frame is identical to before. With step 2, frames 0 and 1 are identical and the seam still holds. A loop length that doesn't divide is refused with a message.
**Your check:** set Animation step to 3 with rain and wind on, and watch the motion go chunky. Export a short loop and check it in Resolve.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.2 Camera moves (like Neon Coast)

**Suggested:** Sonnet 5.5 · high effort (loop-safe camera maths that must also work with thumbnails, shots and exports)
**Goal:** the camera can move during a loop and still loop seamlessly, as in Neon Coast: Off (still camera), Handheld drift, Dolly in and back, Truck side to side, Orbit swing, Crane up and back.
**Build:** settings `camMove`, `camAmt` (amount) and `camCycles` (whole moves per loop), ported from `worlds/neon-coast/src/render/camera.js` (`applyCamMove`) but written fresh in TypeScript. Every move returns to where it started at `t01 = 1`. Each shot can keep its move, like its mood. The amounts are scaled down to suit a quiet town; DESIGN §13's sway limit (0.02 m and 0.3°) is revisited with the owner, since Neon Coast's handheld drift moves about 7 cm. The camera never ends up inside a wall within a move (moves near walls are shortened).
**Claude's tests:** with Off, frames are identical to before. Seam test for every move with the amount at maximum. A frame's camera depends only on `t01`, the shot and the three settings.
**Your check:** open "Down the road", try each move, and export one 6 s loop with Handheld drift to check the seam in Resolve.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.3 Lightning flashes

**Suggested:** Opus 5.5 · high effort (a sky and lighting effect judged by eye, without blown-out frames)
**Goal:** occasional lightning in rain moods, at fixed times in the loop so it repeats seamlessly.
**Build:** a **Lightning** setting (0–1, how often). Each flash is a short double flicker that lights the sky, the clouds' silhouettes and the ground's ambient, placed at seeded times inside the loop. No frame goes fully white (DESIGN §17).
**Claude's tests:** with 0, identical to before. Seam test with Lightning 1. No frame's average brightness passes a set limit.
**Your check:** choose "Rain, late", turn Lightning up, and watch a whole loop.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.4 Town map with click-to-teleport

**Suggested:** Sonnet 5.5 · high effort (interface work, reusing step 2.2's map camera)
**Goal:** press M for a top-down map of the town, with every shot marked. Click a spot to jump there at eye height, or click a shot's mark to open it.
**Build:** uses the debug map camera from step 2.2, drawn in the tool's UI style (DESIGN §16). Landing height follows the ground, and a click on a building lands at its door side instead.
**Claude's tests:** clicking a spot puts the camera at that x and z, 1.6 m above the ground. Clicking a shot's mark opens it exactly. No console errors.
**Your check:** press M, jump to three places, and open two shots from their marks.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.5 A person you can place (and a better-looking one)

**Suggested:** Opus 5.5 · high effort (a model that must fit the PSX look, plus placing it by clicking in the view)
**Goal:** fixes the two problems with today's lone figure: it doesn't look good, and it only stands in one place at the lake.
**Before starting:** the owner downloads one or two CC0 character packs (candidates in SPEC §10: Quaternius's posed or animated characters, Kenney's animated characters; check each page says CC0). Claude lists what it finds and shows a side-by-side sheet of the candidates against today's figure under the default mood, and swaps nothing in until the owner picks one.
**Build:**

- **Place the person:** a "Place person" button, then click the ground in the view to stand them there; drag or use the arrow keys to turn them. A few poses (standing, hands in pockets, looking up, sitting on a bench edge). Their place, facing and pose are saved with the shot, so the position is always known. This replaces the lakeside-only figure; the lake shot keeps a saved place at the wall.
- **The look:** the chosen model goes through the PSX importer, dark and faceless as DESIGN §11 asks, with today's figure as the procedural fallback. No minimum distance from the camera: the owner dropped the 15 m rule (D70).

**Claude's tests:** a placed person comes back in the same place, facing and pose after a reload and in a backup. Shots without one show nobody. With no packs present, the fallback is used with no errors. Contact sheet of the person in 4 areas × 2 moods.
**Your check:** open three shots, place a person in each, save the views, reload, and check they're where you put them.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.5b The person breathes (a simple resting animation)

**Suggested:** Opus 5.5 · medium effort (small, but the movement has to be judged by eye and must loop)
**Goal:** the placed person is no longer frozen. He only ever rests: no walking, gestures or looking around.
**Build:**

- **Resting**, a new setting in the **Person** section, saved with the shot like his pose: **Still**, **Breathing** (his chest and shoulders rise and fall slightly) or **Shifting his weight** (he leans slowly from one foot to the other and back). Both are slow and slight. His feet stay planted, and sitting he only breathes.
- Loop-safe: a whole number of breaths, or of shifts there and back, in every loop, at about a real person's pace whatever the loop's length. It depends only on `t01`, and Animation step holds it along with everything else.
- Works for both men and every pose. The stand-in used without the pack stays still.
- Views saved before this step stay Still, so they look exactly as they did. The limits on how far he moves go into DESIGN §13, and DESIGN §11's "standing still" is reworded.

**Before starting:** settle with the owner whether a newly placed person starts out Still or Breathing.
**Claude's tests:** with Still, every frame is identical to before. Seam test for both movements, in each pose, for a short and a long loop. His feet (or his seat) don't move. The setting comes back after a reload and in a backup. Contact sheet of one loop, close up, for each movement.
**Your check:** place him near the camera, try Breathing and then Shifting his weight, and watch each loop repeat a few times. Then move the camera back to where you'd normally frame him and see whether it still reads. Export a short loop and check it in Resolve.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.7 Laundromat interior

**Suggested:** Opus 5.5 · high effort (a whole interior, judged by eye)
**Goal:** the lit laundromat becomes a room you can stand in, following the Phase 4 recipe (dry volume, glass, one flickering tube, three shots).
**Already there:** step 4.1 built the room itself (D43), with its dry volume, glass, failing back tube and one shot, Laundromat window. This step finishes it (D74).
**Build:**

- Two more shots from inside: **Between the washers** and **Wall of dryers**.
- Things people left: two wheeled carts, soap, folded towels, a washer standing open, a note on a dead dryer, a soap machine, a proper face on the change machine, vent pipes and a floor drain.
- Two fixes: the dryers' doors broke up when seen from across the room, and the west side of the washer island was solid black.

**Claude's tests:** the furnishings stay inside the room and clear of both doors (unit). All three shots render with zero errors in the four area moods, under 400 draw calls, with a seam test on each. The street's view still matches the prototype. Contact sheet `tests/artifacts/laundromat.png`.
**Your check:**

1. Open the sheet, then **Laundromat window**, **Between the washers** and **Wall of dryers** in the app. Try Sodium night and Rain, late.
2. In Wall of dryers, turn **Interior flicker** up and play the loop: only the back light should falter.
3. Open **Across the street**. The laundromat should still glow as it did.
4. Fly round the room. Is it lived in enough, too much, or missing something?

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.8 Gas station store interior

**Suggested:** Opus 5.5 · high effort
**Goal:** the store behind the pumps becomes a room you can stand in, as the laundromat did, looking out at the canopy.
**Build:**

- Real glass in the window and the double doors, where step 4.2 painted a picture. The building keeps its size and its outside.
- Three rows of shelves, a wall of seven coolers (one with a dead tube), a coffee stand, a counter with shelves behind it, a small security screen, a staff door and a clock.
- What somebody was in the middle of: a basket of shopping left by the till, and a floor half mopped. An ICE sign in the window reads backwards from inside.
- The back ceiling tubes flicker with Interior flicker. Everything else is steady.
- Three shots: **Canopy from the store**, **Aisle to the coolers** and **Nobody at the counter**.
- One fix: the ice chest and drinks machine from step 4.2 stood inside the store's walls, where nobody could see them. They're on the walk by the door now.

**Claude's tests:** the furnishings stay inside the room and clear of the door, and the two machines stand outside it (unit). All three shots render with zero errors in the four area moods, under 400 draw calls, with a seam test on each. No rain or snow falls inside. Seen from across the road, the whole room fades together. A click on the store in the town map still lands outside its door. Contact sheet `tests/artifacts/gas-store.png`.
**Your check:**

1. Open the sheet, then the three shots in the app (area **Gas station**). Try Sodium night, Rain, late and Cold snow.
2. In Aisle to the coolers, turn **Interior flicker** up and play the loop: only the back ceiling tubes should falter.
3. Open **Canopy from across Route 9** and **Route 9 leaving town** in White fog, then Sodium night. In White fog the store's window should fade with the canopy, not float. At night it should still glow softly behind the pumps.
4. Fly round the room. Is it lived in enough, too much, or missing something?

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

**Added after approval (the owner, 2026-12-25):** the laundromat, the diner and the motel's room 1 fade with their buildings too (SPEC D76). Before and after: `tests/artifacts/room-fade.png`. Owner checked 2026-12-25.

### 7.9 School hallway interior

**Suggested:** Opus 5.5 · high effort
**Goal:** the school's ground floor becomes a place you can stand in: a long corridor, the lobby behind the front doors, and one open classroom (the owner's choices, 2026-12-25; SPEC D77).
**Build:**

- Real glass in the front doors, where step 4.7 painted dark panes, with a soft glow from the lobby. The rest of the school looks as it did.
- A 45 m corridor of lockers and shut doors. Most ceiling tubes are out, so light falls in pools. The tube by the open classroom flickers with Interior flicker. Everything else is steady.
- A lobby: a trophy case, benches, a cork board, the office hatch with its blind down, a CLOSED card that reads backwards.
- A classroom lit only by the car park's lamp and the light through its open door: chairs up on every desk but one, a half-wiped board.
- What somebody left: a locker standing open with a bag under it, papers on the floor.
- Four shots: **Down the hallway**, **Front doors from the lobby**, **Locker left open** and **Empty classroom**.

**Claude's tests:** the furnishings stay inside their rooms, and the corridor's middle, the front doors and the classroom's doorway are clear (unit). All four shots render with zero errors in the four area moods, under 400 draw calls, with a seam test on each, and look the same merged or not. No rain or snow falls inside. The hallway is drawn only from where it can be seen, and fades with the school. Contact sheet `tests/artifacts/school-hall.png`.
**Your check:**

1. Open the sheet, then the four shots in the app (area **School**). Try Sodium night, Rain, late and Cold snow.
2. In Down the hallway, turn **Interior flicker** up and play the loop: only the nearest ceiling tube should falter.
3. Open **Empty lot and flagpole** in Sodium night, then White fog. The front doors should glow softly at night, and fade with the building in the fog.
4. Fly round the corridor, the lobby and the classroom. Is it lived in enough, too much, or missing something?

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.10 Walk mode (first person)

**Suggested:** Opus 5.5 · xhigh effort (walking on the ground with walls you can't pass through, across the whole town and its interiors)
**Goal:** walk around the town yourself at eye height, instead of flying.
**Build:** a **Walk / Fly** toggle (key V). In walk mode the camera stays 1.6 m above the ground, follows hills, kerbs and floors, and stops at walls, fences, trees and parked cars, with a gentle head bob while moving. It's a way of getting around and finding shots: saving a view works as now, and loops stay still (or use a 7.2 camera move), so exports keep looping. The doors into the interiors swing open as you come near and shut behind you. Shots, thumbnails and flying keep them shut, so no shot changes (SPEC D78).
**Claude's tests:** walking into every building's wall, every fence and the parked cars stops the camera. Walking the length of each road keeps the eye height within a few centimetres. Switching back to Fly leaves the camera where it is. Interiors can be walked into and out of, each door open before you reach it, walking or running, and nothing round it changing as it starts to move. Every shot can be walked away from, and wandering from 1,100 places never ends in a wall or stuck. Contact sheet `tests/artifacts/walking-doors.png`.
**Your check:**

1. Open **Diner from outside** (area **Downtown**) and press **V**. Hold **W** to walk, **Shift** to run, and drag to look.
2. Walk straight at the diner's dark door, left of its big window. It should swing open before you get there. Go in, look round, and come out. Does it swing well, at a good moment?
3. Go west along Main St and Route 9 to the motel, and into room 1 (the door nearest the office, with a 1 on it). Then back, up Elm St and Lake Rd to the lake wall.
4. On the way, try to walk through a wall, a fence and a parked car. Does anything let you through, or trap you?
5. Do the pace and the slight bob feel right?
6. Stand by an open door and save a still. The door should be open in it.
7. Press **V** again. The camera should stay exactly where it is, and the door shuts.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.10b Jump

**Suggested:** Opus 5.6 · high effort (small, but it opens up new places to get stuck, all over the town)
**Goal:** Space jumps while you're walking. Asked for by the owner at 7.10's check (2026-12-25).
**Build:** a jump half a metre high, about two thirds of a second long, that you can steer. It gets you onto things up to about table height, such as benches, picnic tables and a car's hood, but never over a fence or through a wall. You walk off an edge and fall instead of stopping at it. Space only jumps in walk mode. Flying, it still plays and pauses, and **P** now plays and pauses in both (SPEC D79). No shot, export or thumbnail changes.
**Claude's tests:** the same height and length at any frame rate. Every fence in the town jumped at from both sides, walking and running, and none crossed. Jumping about from 1,100 places never ends in a wall, trapped or left hanging. Every walk-in room jumped into and out of. Space and P in both modes, after clicking a button, held down, while typing, with the map open and during an export. Contact sheet `tests/artifacts/walking-jump.png`.
**Your check:**

1. Open any street shot, such as **Diner from outside** (area **Downtown**), and press **V**. Press **Space**, standing still, then walking, then running. Do the height and the landing feel right?
2. Press **P**: the loop should pause, and you can still walk and jump. Press **P** again to play it.
3. Open **Bench by the pond** (area **Park**). Jump onto the bench about 4 m to your left, then walk off its edge. Then turn right round: there's a picnic table 20 m away, a little to the left. Jump onto that too.
4. Open **Main St houses fading into fog** (area **Suburbs**) and try to jump the picket fence ahead on the left. Then open **Car park** (area **Downtown**) and try the red car from its side, then from its hood.
5. Go into the diner and jump about in there. Does anything trap you?
6. Press **V** to fly. **Space** should play and pause, as before.

- [x] Built
- [x] Tests pass
- [x] Owner checked
- [x] **Done**

### 7.11 Third-person view (walk as the person)

**Suggested:** Opus 5.5 · xhigh effort (an animated character in the PSX shader, a following camera, and keeping loops seamless)
**Goal:** see the person from behind as they walk the town, using the model from 7.5 and the walking from 7.10.
**Build:** a third view mode: the camera follows a little behind and above the person, who walks and stands with simple animations (walking, and 7.5b's breathing when he stops). The PSX material learns to bend with an animated model's skeleton. The model has no jumping animation, so in this view Space (7.10b) either does nothing or needs a simple pose made for it: ask which. **Ask the owner first:** a person walking can't make a seamless loop, since they'd end somewhere else. Options: they stand still (breathing, from 7.5b) during loop exports, they walk in a closed path that ends where it began, or a new "take" export that doesn't loop. Bringing in walking, animated people changes SPEC §2.3 and DESIGN §11, so that's recorded in the decision log too.
**Claude's tests:** the animation is deterministic for a given `t01`. Seam test with the person idling. Contact sheet of the walk cycle at the export frame rate.
**Your check:** walk the person down Main St in Rain, late, then stop them under a lamp and export a still and a loop.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

### 7.6 ProRes `.mov` export (deferred)

**Deferred to the end of Phase 7** by the owner (2026-12-25). It keeps its number, so other mentions of 7.6 still point here.

**Suggested:** Opus 5.5 · high effort (a small helper program outside the browser, which changes how saving works)
**Goal:** loops can also come out as one ProRes `.mov`, ready for Resolve, instead of a zip of PNGs.
**Build:** the browser can't run `ffmpeg`, so this needs a small local helper the owner starts on their Mac (D18). It only works with `npm run dev`, never on the site, and the zip stays the default. **Ask the owner first:** is unzipping frames into Resolve painful enough to be worth a second program to run? Adding `ffmpeg` or any package needs their OK (CLAUDE.md).
**Claude's tests:** the `.mov` has the right frame count, size and frame rate, and its first frame matches the PNG export's. With the helper not running, the option is greyed out with a short note.
**Your check:** export the same loop both ways and compare them in Resolve.

- [ ] Built
- [ ] Tests pass
- [ ] Owner checked
- [ ] **Done**

---

## Phase 8: More holidays (after Phase 7)

The owner's choice (2026-12-24): other holidays come once the Phase 7 features are done. Each one becomes a step like 6.1, adding an option to the **Holiday** setting with its own pieces and a DESIGN §18 brief, under the same rules (subtle, anchors at Clutter 0, more with Clutter). Which holidays, and in what order, is the owner's call when Phase 7 is finished. Halloween needs care, since DESIGN §17 rules out horror props.
