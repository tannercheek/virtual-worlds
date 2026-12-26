# CLAUDE.md — working rules for Liminal Town

## What this project is

A browser-based PS1-style 3D town that the owner uses to render stills and **seamless loops** for YouTube videos (finished in DaVinci Resolve). It's built with three.js, TypeScript and Vite. There's no gameplay. The only goal is beautiful, eerie, empty pictures.

It lives at `worlds/liminal-town/` in the owner's **virtual-worlds** repo, which is their Virtual Worlds site on GitHub Pages: a map where each world is an island. A GitHub Actions workflow at the repo root builds this app and publishes it with the site (SPEC §4.1). It also runs locally with `npm run dev`. Outside this folder, change only what a step lists (the workflow, the portal README). Never touch the other worlds.

The owner is **not** a programmer or 3D artist. They review results by looking at them and running the app.

## Read before working

| File | What it's for | When to read |
|---|---|---|
| `PLAN.md` | Build order and checkboxes | Every session. Find the first step not marked **Done**. |
| `SPEC.md` | What to build and how (systems, params, layout, API, tests) | The sections the current step references |
| `DESIGN.md` | How it must look (palette, moods, scale, detail, area briefs) | Before any visual work |
| `reference/prototype.html` | The approved working prototype: the source of truth for the look and the shader code | Phase 1, and whenever unsure how something was done |
| `reference/approved-renders/`, `reference/moodboard/` | What "right" looks like | Before and after visual work |

`reference/` is **read-only**. Never edit or move anything in it.

## How to work a step

1. Open `PLAN.md` and take the **first** step whose **Done** box is unticked. Work on that step only. Don't start the next one, and don't "also quickly" do future steps.
2. Re-read the SPEC and DESIGN sections the step mentions. If something is ambiguous or the docs conflict, **ask the owner** before guessing. Record the answer in SPEC §13 (Decision log).
3. Build it. Keep changes scoped to the step.
4. Test what changed, not everything (the owner's choice, SPEC §13 D65). Fix until green:
   - Always `npm run typecheck` and `npm test` (seconds).
   - Then only the browser tests for what the step touched, plus any the step lists: `npx playwright test --project=e2e holiday panel` runs just `holiday.spec.ts` and `panel.spec.ts`. Aim for under 5 minutes. For a small change after a review, only the tests for that change.
   - For shared drawing code (`src/engine/`, shaders, merging), add `parity`, `renderer` and `psx-material`, and `batching` (8 minutes) only if merging or materials changed.
   - The full `npm run check` (about 25 minutes) runs only at a milestone (★) or when the owner asks. In the report, say which tests ran and that the full run was skipped.
5. **Look at your own screenshots** in `tests/artifacts/` (you can open images) and compare them with `reference/` and `DESIGN.md`. If something looks wrong, fix it before reporting.
6. Tick **Built** and **Tests pass** in `PLAN.md`.
7. Report to the owner in plain language:
   - what changed (2–5 bullets, no jargon),
   - the test results (one line),
   - the step's **"Your check"** list, written out so they can follow it without opening PLAN.md,
   - any screenshots worth opening (give their paths).
8. **Stop and wait.** Never tick **Owner checked** yourself. Only tick it when the owner says it's OK (e.g. "looks good", "checked", "approved").
9. When the owner approves: tick **Owner checked** and **Done**, and the phase's progress box if the phase is complete. **Don't commit.** The owner commits when they choose, so don't commit and don't ask about committing. Then ask whether to start the next step.
10. If the owner asks for changes, make them, re-run the tests, report again, and wait again.

## Non-negotiable rules

**Determinism and loops** (SPEC §6.2)
- Everything that affects a rendered frame is a function of `t01 = frame / N` and seeded data.
- No `Math.random`, `Date.now`, `performance.now` or unseeded noise in `src/engine` or `src/world` (a unit test enforces this). Only preview timing in `main.ts` and timestamps in `export.ts` may read the clock.
- Periodic motion uses integer cycle counts. Flicker uses `pnoise`. Particles use `fract(t01·n + seed)` with integer `n`.
- Any new animated thing needs a seam test (frame at `t01=0` equals `t01=1`).

**Look** (DESIGN §3)
- Every visible surface uses the PSX material or a PSX special shader. Never use `MeshStandardMaterial`, `MeshBasicMaterial` and similar for visible objects.
- No texture filtering, mipmaps, anti-aliasing, shadows, bloom or post effects beyond SPEC §6.1.
- `THREE.ColorManagement.enabled = false`, colours are display values, and the renderer output is linear (as in the prototype).
- Use the exact light colours, palette and mood values in DESIGN §4. Don't invent new hues; ask instead.
- No brands, logos, real place names, people (except the optional lone figure), moving vehicles or horror props.

**Assets**
- CC0 only (SPEC §10). Never download assets yourself. The owner downloads packs and puts them in `assets/models/...`.
- Every model in the manifest needs a procedural fallback. The app must run with `assets/models/` empty.
- Run `npm run assets:report` whenever the manifest changes.

**Dependencies and network**
- Runtime dependency: `three` only (plus `@fontsource/archivo`). **Ask before adding any package**, including dev tools.
- Pin exact versions. The app loads only its own files and makes no requests to other sites.
- Everything must work from GitHub Pages: relative paths only (Vite `base: './'`), and no server code.

**Files the app writes**
- Only as browser downloads, through `src/engine/io.ts` (SPEC §6.12), plus the owner's shots and moods in browser storage. No folder access, and never write anywhere else from the app.
- The project's `presets/` holds built-ins only. They're bundled into the app and the app never writes them.

## Commands

```
npm run dev          # start the app (http://localhost:5173)
npm run build        # build the app the way the site publishes it
npm run preview      # build the whole Virtual Worlds site as Pages would, and open it
npm run typecheck    # TypeScript, strict
npm test             # Vitest unit tests
npm run e2e          # Playwright browser tests (headless Chromium, swiftshader)
npm run check        # typecheck + test + e2e, about 25 minutes (milestones only: see "How to work a step")
npm run shots        # render contact sheets into tests/artifacts/
npm run perf         # performance report with the real GPU → tests/artifacts/perf.md
npm run assets:report  # regenerate assets/ASSETS.md
```

## Code conventions

- TypeScript `strict`. No `any` without a comment explaining why.
- Small modules (under about 400 lines). Zones are data plus calls to kit, props and decals, never shader code.
- GLSL lives in `src/engine/shaders/*.glsl`, imported as strings (`?raw`). Shared chunks hold the light, fog, snap and noise code.
- Units are metres. +x is east, −z is north, y is up. Box helpers take the centre for x and z and the **bottom** for y (as in the prototype).
- Name things after what they are in the town (`lampHead`, `dinerWindow`), not generic names (`mesh2`).
- Comments explain *why*, not *what*.

## Gotchas (learned in the prototype)

- three r187 ships `three.module.js` + `three.core.js` (no `.min` builds). Import addons from `three/addons/...`.
- Uniform objects are **shared by reference** between materials (`{...G, ...}`). Don't clone the globals.
- `BoxGeometry` face order is +x, −x, +y, −y, +z, −z. UVs are rescaled to metres per face (`meterUV`).
- Vertex lighting needs subdivided geometry: max edge 1.6 m on lit surfaces, or light pools disappear.
- WebGL default vertex attributes are `(0,0,0,1)`, which is why the windows path works without `aWin` on other meshes. Keep it behind the `WINDOWS` define anyway.
- Changing `MAX_OUT`/`MAX_IN` recompiles every shader. They are constants.
- Playwright needs `--use-angle=swiftshader --enable-unsafe-swiftshader` to render WebGL headless.
- Read pixels right after rendering (`preserveDrawingBuffer: true` is on) and before yielding to the event loop.
- Decals must be offset at least 0.015 m from their surface to avoid z-fighting at a distance.

## Talking to the owner

- Plain language, short. Explain any technical term you can't avoid in a few words.
- Give exact clicks: which shot, which mood, which slider, what to look for.
- When showing options, show pictures (screenshots in `tests/artifacts/`), not just descriptions.
- Be honest about limitations and anything that didn't work.
