# Neon Coast — performance

Real-GPU frame times per render style. Re-measure with `npm run perf` (opens a Chromium window for about 8 minutes; leave it alone). For a live readout, add `?perf` to the world's URL.

## 2026-12-14 · MacBook Pro, M2 Pro (16-core GPU)

Mac14,9, macOS 26.7.3, Chromium 160 (ANGLE Metal), **on battery**, Low Power Mode off. 15 shots × sunset and rain, motion playing.

| Preset | Size | Frame ms, median shot | Frame ms, worst shot | Live fps | JS + waits ms | Draw calls | Triangles |
|---|---|---|---|---|---|---|---|
| PS4 | 1920×1080 | 16.9 | 20.2 (Parking garage roof, rain) | 58 | 16.8 | 406 | 587 k |
| PS3 | 1280×720 | 4.1 | 5.4 (Hilltop overlook, rain) | 120 | 1.4 | 206 | 323 k |
| PS2 | 640×360 | 1.4 | 5.9 (Hotel room at night, rain) | 120 | 0.8 | 100 | 187 k |

- **Frame ms** is the cost of one frame with no vsync cap: frames rendered back to back, then one pixel read back to wait for the GPU.
- **Live fps** is what the running page reaches (the display tops out at 120). Columns other than the worst shot are medians over the 30 shot × mood runs.
- **PS4 does not hold 60 fps everywhere:** 16 of 30 runs are over 16.7 ms. None is over 25 ms.

### What each PS4 effect costs

Frame ms saved by switching one effect off, in rain. This is the most reliable guide to what a lighter preset would gain (step 2.1).

| Effect off | Ocean Drive looking north (19.0 ms) | Beach at sunset framing (14.4 ms) |
|---|---|---|
| Volumetric light | 6.6 | 4.8 |
| Shadows | 3.7 | 3.0 |
| SSR | 1.6 | 1.4 |
| TAA | 0.7 | 0.5 |
| SSAO | 0.6 | 0.4 |

### Time per pass (ms, median over the 15 shots)

| Pass | PS4 sunset | PS4 rain | PS3 sunset | PS3 rain | PS2 sunset | PS2 rain |
|---|---|---|---|---|---|---|
| shadows | 6.6 | 6.0 | 3.0 | 3.0 | 0.0 | 0.0 |
| scene | 7.1 | 8.5 | 5.6 | 5.8 | 4.3 | 5.3 |
| ssao | 0.9 | 0.9 | 0.7 | 0.7 | – | – |
| ssr | 0.9 | 1.8 | – | – | – | – |
| volumetrics | 5.9 | 6.0 | – | – | – | – |
| bloom | 0.8 | 0.8 | 0.8 | 0.8 | 1.1 | 1.2 |
| composite | 0.9 | 1.0 | 0.5 | 0.6 | 0.5 | 0.6 |
| taa | 0.9 | 0.8 | – | – | – | – |
| final | 0.5 | 0.6 | 0.4 | 0.4 | 0.4 | 0.4 |

**Read these as relative, not as a budget.** The passes add up to more than a whole frame (26.5 ms against 16.9 at PS4, 8.2 against 1.4 at PS2), because they are run one at a time. The first pass of a timed frame (shadows, or scene where shadows are off) also carries the frame's setup and the delay in starting an idle GPU, so it reads high by a few ms.

## 2026-12-15 · PS4 lite (step 2.1), same Mac

Same machine, browser and battery conditions as above; PS4 re-measured in the same run, so the two rows compare directly. `npm run perf -- PS4 PS4Lite`.

| Preset | Size | Frame ms, median shot | Frame ms, worst shot | Live fps | JS + waits ms | Draw calls | Triangles |
|---|---|---|---|---|---|---|---|
| PS4 | 1920×1080 | 17.0 | 21.0 (Arcade window, sunset) | 57 | 16.9 | 406 | 587 k |
| PS4 lite | 1600×900 | 8.3 | 9.6 (Arcade window, sunset) | 114 | 1.8 | 294 | 448 k |

- PS4 lite: 900p, volumetric light and SSR at quarter resolution (volumetrics with 12 steps instead of 18), 2 shadow cascades with the far one redrawn every other frame. **Live view only:** exports render every effect in full, byte-identical to PS4 at the same size.
- PS4 is over 16.7 ms in 17 of 30 runs (none over 25 ms). PS4 lite is under 16.7 ms in all 30 (worst 9.6 ms).
- Draw calls and triangles for PS4 lite are medians over frames that alternate between drawing the far cascade and reusing it (189 and 276 calls on one test shot).
- The auto-suggest (average frame interval over 25 ms, after 10 warm-up frames) does not trigger on this Mac, so PS4 stays the default (decision D4).

Time per pass (ms, median over the 15 shots):

| Pass | PS4 sunset | PS4 rain | PS4 lite sunset | PS4 lite rain |
|---|---|---|---|---|
| shadows | 6.9 | 7.0 | 3.8 | 2.8 |
| scene | 7.3 | 9.0 | 6.4 | 7.2 |
| ssao | 0.9 | 0.9 | 0.8 | 0.8 |
| ssr | 1.0 | 1.8 | 0.7 | 0.9 |
| volumetrics | 6.0 | 5.8 | 1.4 | 1.3 |
| bloom | 0.9 | 0.9 | 0.8 | 0.8 |
| composite | 0.9 | 1.0 | 0.7 | 0.8 |
| taa | 0.9 | 0.9 | 0.7 | 0.7 |
| final | 0.6 | 0.6 | 0.5 | 0.5 |

## 2026-12-15 · Contact shadows (step 2.3), same Mac

Same machine and browser, **on battery** (about 35%). PS4 at 1920×1080, 15 shots × sunset and rain, frame ms with no vsync cap (as above), the contact pass switched off and on for each shot in turn. Measured with a one-off script (`contact` is a setting, not a preset, so `npm run perf` has no row for it); raw numbers in `tests/out/contact_perf.json` (not committed).

| Mood | Frame ms, contact off (median shot) | Contact on | Contact pass alone (overlay, median) |
|---|---|---|---|
| Sunset | 16.2 | 16.7 | 1.0 |
| Rain | 17.0 | 17.7 | 1.0 |

- **Cost: +0.6 ms median, +1.1 ms worst** (shot 8, rain) over the 30 runs. One run read 1.2 ms faster with it on (noise; frames back to back on battery vary by about a millisecond).
- The pass: one half-resolution full-screen pass (12-step ray march toward the key light, one cascade lookup, the 20 nearest lamps, up to 32 AO proxies) and two depth-aware blur passes: +3 draw calls per live frame, +24 per 8-sample export frame.
- It runs in PS4 and PS4 lite (not measured separately at lite's 900p); PS3 and PS2 leave it off.

## How the overlay times passes

About once a second, one frame waits for the GPU after each pass (a 1-pixel read-back from that pass's target) and times it with the clock. The frames just after it are left out of the other numbers. In a check on 2026-12-14 the overlay did not change the frame rate (51.3 fps without it, 49–50 with it, on a heavy PS4 shot).

`EXT_disjoint_timer_query_webgl2` is available here but was not used: on ANGLE Metal each query reported about a whole frame or more for a single pass (the final filter read 17.7 ms in a 17 ms frame).

**JS + waits** is the time the CPU spends in the frame, including time blocked in GL calls until the browser's GPU process catches up. At PS4 it is mostly waiting: in one sampled frame, `uniform3fv` calls alone took 14.6 of 19.4 ms.

## 2026-12-15 · Depth of field (step 2.2), same Mac

PS4 at 1920×1080, on battery. Frame ms with no vsync cap (60 live frames back to back, median of 3 runs), from a quick script rather than `npm run perf`. Depth of field is off by default and costs nothing then.

| Shot | Off | Aperture 0.5 | Aperture 1 |
|---|---|---|---|
| Ocean Drive looking north, rain (fov 55) | 18.9 | 21.4 (+2.5) | 24.4 (+5.5) |
| Hotel sign close-up, night (fov 34) | 12.7 | 16.6 (+3.9) | 25.5 (+12.8) |
| Last Call bar, night (fov 60) | 18.2 | 19.7 (+1.5) | 22.1 (+3.9) |

- The cost is the half-res gather. Its sample count grows with the largest blur (rings of 8i samples, up to 8 rings = 289), and a narrower field of view blurs more at the same aperture, so the close-up at aperture 1 is the worst case.
- If it is too slow live, lower the aperture first. Exports are offline, so the cost only matters for the live view.
