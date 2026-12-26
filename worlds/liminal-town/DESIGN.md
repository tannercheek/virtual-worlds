# DESIGN — Liminal Town

> The concrete visual rules that keep every area, prop, mood and shot coherent.
> When you're unsure how something should look, the answer is here, or in `reference/approved-renders/` and `reference/moodboard/`.
> The approved prototype (`reference/prototype.html`) **is** the baseline look. The owner said it is "basically there". New work should feel like more of the same place, not a new style.

---

## 1. North star

**An empty small town at the edge of the world, rendered by a 1999 games console, at the hour when nobody is out.**

Three words: **Empty. Quiet. Waiting.**

- Eerie and melancholy, never horror. No blood, no monsters, no threats, no jump-scare props.
- It should feel like someone *just* left: lights are on, a car is parked, a TV glows, a sign flickers, but there's nobody there.
- The fog is the edge of the world. The town always dissolves into it.
- Familiar, ordinary places: a diner, a laundromat, a motel, a school, a cul-de-sac. The strangeness comes from emptiness and light, not from odd objects.

---

## 2. What we take from each reference

| Reference | What to take | What to leave |
|---|---|---|
| **Prototype renders** (`approved-renders/`) | Sodium pools of light on asphalt, power lines against fog, lit storefront as the hero, booth-by-the-window interior, the overall density of the PSX filter. This is the baseline. | — |
| **Ref 1: snow from a high window** (`ref-1-snow-high-window.jpg`) | A high vantage over slab apartment blocks. Cold blue-grey, very low contrast. Big near flakes and fine far flakes. Snow-covered flat ground with faint light spots. A dark window frame cutting one edge of the frame. | — |
| **Ref 2: lake overlook in rain** (`ref-2-lake-overlook-rain.jpg`) | A layered depth recipe: wet concrete pad in front, then a low wall, then misty water, then dark pines, then mountain silhouettes, then a **warm amber band at the horizon**. Rain and puddle reflections. One old car. A lone figure as a silhouette. | Photoreal detail. We keep the composition, not the fidelity. |
| **Ref 3: PSX car park, purple fog** (`ref-3-psx-carpark-purple.jpg`) | **Mauve/purple fog**, very visible ordered dither, a slightly soft low-res feel, sparse snow, a brick wall with a painted stripe, faded parking lines, a boxy old hatchback. Proof that a low-light scene can be low contrast with lifted blacks. | — |
| **Ref 4: CRT desk by a snowy window** (`ref-4-crt-desk-snow-window.jpg`) | **Warm interior, cold exterior.** A desk with a CRT monitor, keyboard and mug against the window. Curtains framing the window. Apartment blocks outside with scattered warm lit windows. Snow seen through glass. | The operating-system logo on screen. Our screen shows a generic soft-blue desktop glow with no logos or real UI. |

Common thread: **soft, low-contrast, lifted blacks, limited palettes, one or two warm light sources in a cold world.**

---

## 3. PSX rendering rules (non-negotiable)

1. Render small (default 480×270), upscale only with whole-number nearest neighbour.
2. No texture filtering, no mipmaps, no anti-aliasing, no shadows, no PBR, no normal maps, no bloom.
3. Lighting is per vertex. Large lit surfaces are subdivided (max edge 1.6 m) so light pools read.
4. Vertex wobble on (default 1), affine warp on (default 0.6). Both can be dialled down per shot, never removed from the engine.
5. Colour depth 5 bits per channel with ordered (Bayer 4×4) dither is the default. The dither pattern should be **visible** at 1:1, as in ref 3.
6. Fog is always on. Minimum fog density is 0.012, even in "clear" moods. Nothing in the world is ever seen with a sharp edge against an empty sky.
7. Blacks are lifted in most moods (`lift` 0.02–0.06). Pure #000000 should only appear in deliberate tiny shadows, never in large areas.

---

## 4. Colour

### 4.1 Global rules

- Every frame is dominated by **two or three hues**: the fog/ambient hue (cool: blue-grey, mauve, green-grey, or warm brown-grey for sodium nights) plus **one or two light accents**.
- Saturation stays restrained (post `sat` 0.55–0.9). Strong saturation is reserved for small emissive things: a neon sign, a traffic signal, a lit window.
- Texture albedo stays between about 12% and 75% brightness. No pure white or pure black texels in base textures. Paint, signs and snow can reach 85%.

### 4.2 Light colours (use these exact values)

| Light | Hex | Where |
|---|---|---|
| Sodium streetlight | `#ff9a3c` | Main streets, parking lots |
| Mercury vapour | `#b9f0c8` | Older side streets, the warehouse, the school lot |
| Fluorescent tube | `#d8f0e0` | Diner, laundromat, gas canopy, motel office, school |
| Incandescent / porch | `#ffc890` | Porches, apartment and house interiors, motel room lamps |
| TV / CRT glow | `#8fb0ff` | Lit windows (some), motel TV, apartment CRT |
| Neon red-pink | `#ff4a64` | COIN LAUNDRY, VACANCY, DINER (when lit) |
| Neon blue | `#5ac8ff` | At most one sign in the whole town |
| Signal amber / red | `#ffb833` / `#ff2a1a` | Traffic signal, radio-mast beacon |

### 4.3 Material palette (base albedo before lighting)

| Material | Hex (base) | Notes |
|---|---|---|
| Asphalt | `#424244` | Cracks `#222223`, specks `#505050` |
| Concrete / sidewalk | `#76746e` | Joint lines `#52504c` every slab |
| Red brick | `#6c382c` | Mortar `#58524c` |
| Brown brick | `#503e34` | Mortar `#46423e` |
| Stucco warm | `#928a78` | Grime streaks from the bottom up |
| Stucco green-grey | `#768074` | Laundromat, motel |
| Panel concrete (apartments) | `#7a7c7a` | Panel seams every 3 m × 2.8 m, slight colour variation per panel |
| Siding blue / beige | `#687882` / `#969280` | Horizontal planks, 0.3 m |
| Shingles | `#3a3434` | |
| Grass | `#2c3824` | Lighter blades `#425030` |
| Pine needles | `#1e2a20` | |
| Water (deep) | `#121a1e` | Reflections come from fog and horizon colour |
| Car paints | `#7a3438`, `#3e4a56`, `#6a6650`, `#4a4a4c`, `#5a6a5c` | Faded, never glossy-bright |

### 4.4 Built-in moods

`lift`, `mist` and `horizonGlow` are all built (Phase 3) and every built-in mood lists them. One difference from the table: `sodium-night` ships with `lift` 0, not 0.02, so it stays exactly the prototype look the parity images are drawn with (SPEC D38, open for the owner). Moods marked † are new and come from the references. Christmas Eve (step 6.2) is made only from values the other moods use. It doesn't turn the Holiday setting on (SPEC D58).

| id / name | fog | fogColor | skyColor | ambientColor @ amb | moonColor @ moon | lampColor @ lamp | windows | interiorColor @ int | weather | sat / contrast / lift | extras |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `sodium-night` Sodium night | 0.045 | `#2d2620` | `#0a0a0e` | `#2a2c36` @0.55 | `#6f7f9f` @0.25 | `#ff9a3c` @1 | 0.22 | `#d8f0e0` @1 | none | 0.85 / 1.05 / 0.02 | — |
| `rain-late` Rain, late | 0.05 | `#262421` | `#08080a` | `#2a2c34` @0.5 | `#6f7f9f` @0.15 | `#ff9a3c` @1 | 0.18 | `#d8f0e0` @1 | rain 0.7, wet 0.85, wind 0.45 | 0.8 / 1.05 / 0.02 | — |
| `snow-night` Snow night | 0.04 | `#3c404b` | `#15171e` | `#59617a` @0.7 | `#8d9cc0` @0.3 | `#ffa04a` @1 | 0.3 | `#d8f0e0` @1 | snow 0.6, snowCover 0.75, wind 0.25 | 0.75 / 1.0 / 0.03 | — |
| `blue-hour` Blue hour | 0.035 | `#3a465a` | `#141b2b` | `#5a6a88` @0.75 | `#7d8fb5` @0.35 | `#ff9a3c` @0.85 | 0.35 | `#d8f0e0` @0.9 | none | 0.8 / 1.0 / 0.03 | — |
| `mercury` Mercury vapor | 0.05 | `#1c2420` | `#070909` | `#26302c` @0.5 | `#7f9f8f` @0.15 | `#b9f0c8` @1.1 | 0.12 | `#d8f0e0` @1 | none | 0.8 / 1.05 / 0.02 | — |
| `overcast` Overcast day | 0.028 | `#8d9294` | `#a9adae` | `#a4a9ab` @0.95 | `#c8cbc9` @0.35 | — @0 | 0 | `#d8f0e0` @0.6 | none | 0.65 / 1.0 / 0 | signs 0.3 |
| `white-fog` White fog | 0.085 | `#7c7f7a` | `#878a85` | `#8b8f8a` @0.8 | `#c8cbc9` @0.15 | `#ffb060` @0.5 | 0.05 | `#d8f0e0` @0.7 | none | 0.6 / 1.0 / 0 | mist 0.4, signs 0.5 |
| `purple-haze` † Purple haze (ref 3) | 0.06 | `#4b4058` | `#3a3245` | `#6a5c78` @0.8 | `#9a8ab8` @0.3 | `#ffb070` @0.6 | 0.1 | `#d8f0e0` @0.8 | snow 0.15, wind 0.2 | 0.7 / 0.92 / 0.05 | dither 1.0, mist 0.2 |
| `cold-snow` † Cold snow (ref 1) | 0.05 | `#5a6270` | `#3b424e` | `#7a8496` @0.85 | `#9aa8c0` @0.35 | `#ffa04a` @0.7 | 0.35 | `#ffc890` @1 | snow 0.8, snowCover 0.9, wind 0.3 | 0.55 / 0.9 / 0.05 | — |
| `amber-dusk-rain` † Amber dusk rain (ref 2) | 0.035 | `#59605a` | `#6e6a5c` | `#6a716a` @0.85 | `#d8b080` @0.25 | `#ff9a3c` @0.2 | 0.08 | `#ffc890` @0.8 | rain 0.6, wet 0.9, wind 0.4 | 0.7 / 0.95 / 0.04 | horizonColor `#d9a35a`, horizonGlow 0.6, mist 0.5, mistHeight 3 |
| `warm-window` † Warm window (ref 4) | 0.045 | `#2c3240` | `#121722` | `#3a4458` @0.7 | `#7a8cb0` @0.3 | `#ffa04a` @0.9 | 0.5 | `#ffc890` @1.2 | snow 0.6, snowCover 0.8 | 0.8 / 1.0 / 0.03 | interiorFlicker 0 |
| `christmas-eve` Christmas Eve | 0.045 | `#3c404b` | `#15171e` | `#59617a` @0.7 | `#8d9cc0` @0.3 | `#ffa04a` @1 | 0.5 | `#ffc890` @1.2 | snow 0.6, snowCover 0.9, wind 0.2 | 0.8 / 0.95 / 0.05 | — |

A mood that lists no weather sets rain, snow, snowCover and wet to 0. Every built-in mood sets lightning to 0.

---

## 5. Light and darkness

- **Pools, not fill.** Light comes in pools separated by darkness. Between two streetlights there should be a visibly darker stretch.
- **One hero light per shot.** Every composed shot has a single brightest focus (a storefront, a window, a canopy, a lamp), with at most two secondary sources. If a shot has more, darken or remove some.
- **Practicals are visible.** If a surface is lit, the source (lamp head, fixture, window, sign) is in frame or clearly just off frame. No unexplained light.
- **Flicker is rare and gentle.** In any one view, at most one light flickers noticeably. Flicker is drop-outs (brief dims), not strobing.
- **Interiors glow outward.** A lit interior spills a soft patch of its colour onto the ground outside its window.
- Default ranges: streetlight 17 m, porch 6 m, storefront glow 10 m, neon 6 m, signal 11 m, interior fixtures 7–8 m.

---

## 6. Geometry and scale

Chunky, boxy, honest shapes, the way a 1999 artist would build them with a tight budget.

| Thing | Size |
|---|---|
| Floor-to-floor height | 3.2 m (apartments 2.8 m) |
| Door | 1.0 × 2.1 m |
| Window (upper floor) | 1.1 × 1.5 m, centred 1.9 m above the floor |
| Road lane | 4 m (two-lane road = 8 m) |
| Sidewalk | 3 m wide, curb 0.15 m |
| Streetlight | 6.2 m pole, 1.7 m arm |
| Power pole | 8.8 m, crossarm 2.2 m, wires 8.4 m with 0.9 m sag per 25 m |
| Parking bay | 2.5 × 5 m |
| Car | about 4.3 × 1.8 × 1.45 m |
| Tree (street) | 4.5–6 m; pine 8–14 m |
| Camera eye height | 1.6 m standing, 1.25 m seated, 0.9 m low angle |

- Cylinders have 6–8 sides. No bevels or rounded edges, except what the CC0 models already have.
- Every building has a **cap or parapet trim** and something on its roofline or walls (AC units, vents, downpipes, signage, antennas) so silhouettes aren't plain boxes.
- Variation comes from seeded choices: width, height, material, window rhythm, ground-floor type (storefront, shutter, blank, door).

---

## 7. Textures

- Sizes 16, 32, 64 or 128 px only. Texel density is about **3–5 cm per texel** on buildings and ground (a 64 px brick texture covers 2 m).
- Procedural recipes: base noise, then structure (rows, slabs, planks, panels), then grime (dark streaks hanging down from the top, staining under windows), then a few specks.
- Imported model textures are graded to match: Kenney packs at saturation ×0.6 and value ×0.85 by default, Quaternius at ×0.7 and ×0.9. Tune per pack only if something still looks too toy-like.
- A file in `assets/textures/<name>.png` overrides the procedural texture with the same name (for hand-made textures).

---

## 8. Detail and clutter (the "slightly more detail" brief)

The owner liked the prototype and asked for **slightly more detail**. That means layered clutter, not new styles. Every street-level shot should have three layers:

1. **Hero:** the lit thing the shot is about.
2. **Mid props:** objects with clear silhouettes: hydrants, newspaper boxes, benches, bins, parked cars, signs, utility boxes, phone booths, mailboxes, cones, shopping carts, dumpsters.
3. **Surface detail:** cracks, oil stains, manhole covers, storm drains, faded paint, puddles (only when wet), leaves, litter, weeds along wall bases and fence lines, faded posters, wall stains, downpipes, AC units, fire escapes, vents, satellite dishes.

Density (at `clutter` = 0.6): at least 3 mid props and 6 surface details visible in any street shot. Clutter is seeded, so it's the same every launch. Nothing blocks a doorway or sits in the road (except a cone or barrier on purpose).

Per-area clutter lists are in §14.

---

## 9. Words and signs

- Short, generic words only: OPEN, CLOSED, DINER, COIN LAUNDRY, MOTEL, VACANCY, NO VACANCY, OFFICE, ICE, GAS, FOR LEASE, SCHOOL, BUS, STOP, ONE WAY, NO PARKING, PHONE, KEEP OUT.
- Invented names are allowed: street signs (Main St, Elm St, Maple Ct, Lake Rd, Route 9) and the town name on the water tower (leave blank until the owner picks one).
- **No real brands, logos, companies, products, operating systems, or real place names.** No paragraphs of legible text. Menus and notices use squiggle lines or 3–4 short words.
- Neon signs may have dead letters (e.g. VAC_NCY). At most one per area.
- Fonts in textures are drawn with a bold generic sans-serif at tiny size so they render chunky.

---

## 10. Weather looks

| Effect | Look |
|---|---|
| Rain | 1 px streaks, nearly invisible in darkness and bright where they cross light pools. Slants with wind. Wet ground shows smeared highlights under lamps. |
| Snow | 1–4 px square flakes, bigger near the camera. Lit orange under sodium lamps. With snow cover, roofs, ledges, car tops and ground turn soft white-grey (not pure white). |
| Window glass | A faint tint plus droplets that catch interior light. Drops are only visible when it rains or snows. |
| Fog | Always present. Colour sets the mood. Distant geometry fades fully into `fogColor`. |
| Lightning | Far-off sheet lightning, never a bolt. The sky lights up behind dark clouds, the fog and wet streets catch it, and lamps keep their own colour. Its colour is `#9aa8c0`, Cold snow's moonlight. Plain on dark nights, barely there by day. |
| Ground mist | Low white-grey layer: field, lake, park pond, forest floor. |
| Horizon glow | A warm band low in one direction. Mostly for dusk moods and the lake. |

---

## 11. People and vehicles

- **Empty by default.** No people anywhere in built-in shots.
- Optional **lone figure**: one posed person, off by default and saved with the shot. A man in a hoodie or a man in a suit, in dim, muted clothes, with no eyes or mouth. He stays where he is, standing, with his hands in his pockets, looking up or sitting. The town's lamps and fog light him like anything else, so far off or against a light he's still a silhouette. The owner places him and chooses how close the camera gets: there's no minimum distance (D70, D71). Never more than one. At rest he breathes, shifts his weight from foot to foot, or is quite still (§13, D73); he never walks, gestures or looks around. (PLAN 7.11 may let him walk; any change to these rules is decided there.)
- Vehicles are **parked** only, never driving. Older, boxy shapes. Faded paint from the palette. Some with a light layer of snow or rain sheen per weather. No headlights on.

---

## 12. Interiors

- **The window is the hero.** Interior shots are composed so the window and the world outside take a third to a half of the frame.
- **Warm inside, cold outside** (or the reverse for fluorescent spaces like the diner: green-white inside, warm sodium outside).
- Interior fog is 22% of exterior, so rooms stay readable. Seen from outside, a street-level room takes up to 45% (the school's, across its car park, 70%), so its window fades with its building instead of floating (SPEC D75–D77).
- Each interior has **one** practical that can flicker (`interiorFlicker`). Everything else is steady.
- Required clutter per interior is listed in §14.
- A sign or object that reads backwards from inside (like the diner's CLOSED sign) is encouraged once per interior.

---

## 13. Motion in loops

Subtle and slow. The loop should feel like time passing in a place where nothing happens.

| Motion | Limit |
|---|---|
| Tree sway | ≤ 0.35 m at the top of a 6 m tree at wind 1 |
| Wire sway | ≤ 0.18 m |
| Flicker | Drop-outs lasting 0.05–0.4 s, rare |
| Signal blink | about 1 Hz |
| Beacon blink | about 0.5 Hz |
| Rain | Real speed (about 9–10 m/s) |
| Snow | About 1 m/s, with drift |
| Water ripples | Slow, about 1 tile per loop |
| Camera | Static by default. Camera moves (SPEC §6.9) are slow and return to the shot. Handheld drift stays within 0.02 m and 0.3° at amount 1; the slider goes to 3 times that, and whether to go past 1 is the owner's to decide (D67) |
| Lightning | Off by default. A quick double flicker, over in about 1 s, at most about one every 4 s. No more than three flickers in any second |
| The person at rest | Breathing: about 14 a minute, chest and shoulders up by at most 5 cm. Shifting his weight: about 10 s there and back, hips 4.5 cm to each side, nothing further than 10 cm. His feet never slide. In a short loop he moves less, not faster (D73) |
| Holiday bulbs | Slow fades only, a few bulbs at a time, whole cycles per loop. No chasing or blinking patterns |

Nothing pops, jumps or changes suddenly, except lightning, when it's turned on. A loop must be pleasant to watch repeat for an hour.

---

## 14. Area briefs

Each area lists its mood leaning, hero elements, clutter and **three must-have shots** (camera height and FOV in brackets).

### Downtown (exists; extend)
- **Leaning:** sodium night. Prototype layout is the anchor.
- **Hero:** the diner window, the lit laundromat, the blinking signal at Elm St.
- **Add:** bus shelter with a timetable board (squiggles), a phone booth, a storm drain on each block, a fire escape on the 3-storey brick building, faded posters, a shopping cart in the alley, leaves in gutters.
- **Interior (laundromat):** washers along a wall and in an island, a wall of stacked dryers with vent pipes, a folding table with soap and towels, moulded chairs at the window, wheeled carts, a soap machine and a change machine, a notice board, one washer left open, a note on a dead dryer, an OPEN card that reads backwards. The back tubes flicker.
- **Laundromat shots:** Laundromat window (1.25 m, 58°) · Between the washers (1.3 m, 55°) · Wall of dryers (1.3 m, 55°).
- **Shots:** Diner booth (1.3 m, 62°) · Across the street (1.6 m, 55°) · Under the lamp (1.0 m, 58°). The four other prototype shots stay as built-ins too.

### Gas station
- **Leaning:** fluorescent white canopy as a bright island on dark Route 9; mercury or sodium on the road.
- **Hero:** the canopy and its bank of tubes (one tube dead, one flickering).
- **Clutter:** pumps with blank screens, squeegee bucket, oil-stained concrete, ice chest, payphone with a dangling handset, a price sign with numbers only, tyre-air post, a few weeds, a cone.
- **Interior (store):** three rows of half-stocked shelves, a wall of lit coolers with one dead, a coffee stand, a counter with a till and shelves of small packets behind it, a security screen showing the empty room, a staff door, a mop bucket and a plain yellow floor sign, a basket of shopping left by the till, an ICE sign that reads backwards. Goods have bands of faded colour, never words. The back tubes flicker.
- **Store shots:** Canopy from the store (1.3 m, 58°) · Aisle to the coolers (1.3 m, 58°) · Nobody at the counter (1.35 m, 55°).
- **Shots:** Canopy from across Route 9 (1.6 m, 50°) · Payphone close-up with the canopy behind (1.3 m, 60°) · Route 9 leaving town into fog, with the canopy glow in the rear (1.7 m, 45°).

### Motel
- **Leaning:** warm neon and porch lights against blue-grey fog.
- **Hero:** the VACANCY sign (one dead letter) over the lot.
- **Clutter:** numbered doors, curtains glowing in two rooms, an ice machine, a vending alcove, chairs outside doors, an ashtray stand, a cleaning cart left on the walkway, parking bumpers.
- **Interior (room):** bed, TV on a dresser (flickering blue), a lamp, a curtained window onto the lot and the neon, a rattling AC unit, a framed generic landscape picture.
- **Shots:** VACANCY over the lot (1.6 m, 55°) · Walkway of doors (1.6 m, 50°) · From the bed through the curtains (1.1 m, 60°).

### Apartment blocks
- **Leaning:** cold snow (ref 1) and warm window (ref 4).
- **Hero:** rows of windows with a scattered few warm ones. Snow over the courtyard.
- **Clutter:** playground (swings, a slide, a climbing frame), benches, a row of garages, parked cars under snow, bins, clotheslines, balconies with clutter boxes, entrance canopies with a single bulb each.
- **Interior (4th-floor apartment):** desk against the window with a **CRT monitor** (soft blue generic desktop glow), keyboard, mug, a lamp, books, a radiator under the window, curtains, a chair. The view looks across the courtyard to the opposite block.
- **Shots:** High window over the courtyard (ref 1 framing, from the 4th-floor apartment, about 10 m up, 55°) · CRT desk by the window (ref 4 framing, 1.3 m, 60°) · Playground from the ground (1.0 m, 58°).

### Park
- **Leaning:** white fog, blue hour, or snow.
- **Hero:** a globe lamp beside a bench at the pond's edge.
- **Clutter:** paths with edging, benches, globe lamps (some dead), bins, a gazebo, a drinking fountain, a small footbridge, reeds at the water, fallen leaves, a lost glove on a bench.
- **Shots:** Bench by the pond (1.25 m, 55°) · Gazebo in fog (1.6 m, 50°) · Path into the trees (1.6 m, 45°).

### Suburbs
- **Leaning:** sodium or blue hour. One porch light per few houses. TV glow in one window.
- **Hero:** the turning circle at the end of Maple Ct under a single streetlight.
- **Clutter:** mailboxes on posts, picket and chain-link fences, hedges, a basketball hoop, a kid's bike on a lawn, garbage bins at the kerb, sprinkler heads, cars in driveways, a garage door half open with light inside.
- **Shots:** End of the cul-de-sac (1.6 m, 50°) · Front yard with hoop (1.0 m, 58°) · Main St houses fading into fog (1.7 m, 45°).

### School
- **Leaning:** overcast day or mercury night; white fog for the field.
- **Hero:** the empty parking lot with the flagpole (rope only, no flag).
- **Clutter:** bike racks, bus shelter on Elm, chain-link around the field, bleachers, goalposts, a scoreboard (blank), lines on the field under snow, a single classroom light on, cones.
- **Interior (hallway, lobby and one classroom):** a long corridor of faded blue lockers and shut classroom doors under a ceiling of tubes that are mostly out, so light falls in pools with dark between them. The tube by the open classroom flickers. A trophy case, a cork board, the office hatch with its blind down, a CLOSED card that reads backwards, dropped papers. A locker left open with a bag under it. In the classroom, chairs up on every desk but one, a board half wiped, and no light but the car park's lamp through the windows. From outside, the front doors glow softly.
- **Hallway shots:** Down the hallway (1.3 m, 50°) · Front doors from the lobby (1.25 m, 58°) · Locker left open (1.1 m, 55°) · Empty classroom (1.4 m, 60°).
- **Shots:** Empty lot and flagpole (1.6 m, 50°) · Bleachers and field in fog (1.6 m, 45°) · Bus shelter on Elm (1.3 m, 58°).

### Forest
- **Leaning:** any. Best with white fog, rain, or cold snow.
- **Hero:** the trail vanishing into fog.
- **Clutter:** pines in depth, fallen logs, stumps, rocks, ferns (alpha quads), a trail sign with a blank map, a rotting bench, the power-line cut with poles marching into fog.
- **Shots:** Trail into fog (1.6 m, 50°) · Lone bench among pines (1.3 m, 55°) · Power-line cut (1.6 m, 45°).

### Lakeside overlook
- **Leaning:** amber dusk rain (ref 2) or white fog.
- **Hero:** the low concrete wall and the view over the lake to the mountains, with the warm horizon.
- **Clutter:** wet asphalt pad with puddles and faded parking bays (owner's choice, D54), an old car, a coin-operated viewer, a bin, a sign, pines framing both sides, a guardrail on Lake Rd. The optional lone figure belongs here.
- **Shots:** Overlook with the old car (ref 2 framing, 1.6 m, 55°) · Lake and mountains (1.6 m, 45°) · Lake Rd through the pines (1.6 m, 50°).

---

## 15. Shot composition

- Eye level (1.6 m) by default. Low (0.9–1.0 m) for props. Seated (1.25–1.3 m) for interiors. High (8–12 m) only from windows.
- FOV 45–65°. Wide-angle distortion breaks the mood.
- Use leading lines: the road's centre line, power lines, fences, the curb.
- Keep the fog horizon visible in most exterior shots. That band is the signature.
- Put the hero light on a third, not dead centre (except symmetrical shots like the walkway of doors).
- Leave negative space (dark sky, fog, empty road). Empty is the subject.

---

## 16. Tool UI style

Keep the prototype's look:

- Near-black panels: `#0b0c0d` background, rail `#121315`, raised `#17181b`, lines `#25272b`.
- Bone ink `#d8d3c8`, muted `#8d897f`, sodium accent `#e0954a` (primary button, slider accent, focus ring).
- Font: Archivo, bundled locally. 14 px controls, 13 px labels, 17 px rail title.
- The viewport is pixelated and letterboxed in near-black. The UI never draws over the image (except the brief hint and toasts at the edges). The town map (M, SPEC §7) is a window of its own over the whole app, in the same colours: sodium marks for built-in shots, bone ink for the owner's own, faint bone outlines round buildings. On the Virtual Worlds site, a small "Worlds" link back to the map sits at the top left and fades out when the mouse is still. H hides everything.

---

## 17. Don'ts

- No smooth or filtered textures, bloom, lens flares, depth of field, motion blur, chromatic aberration or film-scratch effects. (The owner adds overlays in Resolve.)
- No bright saturated daylight scenes, blue skies, sunshine or long hard shadows.
- No people in the default state, no animals, no moving vehicles.
- No brands, logos, real places or legible long text.
- No horror props (blood, bodies, gore, monsters, satanic symbols).
- No fully black frames or blown-out white frames.
- No new visual style per area. It's one town, one console, one night.

---

## 18. Holiday dressing

Added for PLAN Phase 6. A holiday is an optional layer on top of the town (`holiday` setting, Off by default). The rule is **subtle, never tacky**: the town should look as if a few people put a few things up, some of them years ago, and nobody came back to take them down.

- **Amount follows Clutter.** A handful of anchor pieces show at any Clutter. The rest come in as Clutter rises, and at Clutter 1 it's still restrained: at most about one decorated house in three, and one or two pieces per storefront.
- **Mostly warm, some colour.** Most strings are incandescent warm white (`#ffc890`). About one string in three is coloured, mixing only §4.2's colours (neon red-pink, TV blue, signal amber, mercury green), a little dimmer and more faded than the warm ones, the way old bulbs go. Every area with strings has at least one coloured string, and one of the anchor pieces (shown even at Clutter 0) is a coloured string, so Christmas always reads as Christmas. Some bulbs are dead. Bulbs are small points of light, never a bright outline round a whole building. A decoration never outshines a shot's hero light.
- **Worn and real.** Wreaths are dark green with a muted red bow, slightly lopsided. Garlands sag. Strings droop between their hooks and stop short of the corner. Paper snowflakes are taped to glass. A thrown-out tree waits at the kerb. Snow settles on all of it.

**Christmas pieces**

| Where | Pieces |
|---|---|
| Downtown | Wreath on the diner door, a string of bulbs inside the diner window, garlands with a bow on a few lamp posts, a wreath or a short string on one or two shopfronts |
| Gas station | One string along the canopy's front edge, a few bulbs dead |
| Motel | Wreath on the office door, one faded multi-colour string along part of the walkway rail |
| Apartment blocks | Wreaths on a few entrance canopies, a small lit tree or a string of bulbs in a few windows |
| Suburbs | Strings along a few eaves and porch rails, wreaths on some doors, a small lit tree in one front window, a thrown-out tree at the kerb on Maple Ct |
| School | Paper snowflakes in the one lit classroom's window |
| Park, forest, lake | Nothing, or at most a single wreath on the gazebo. Wild places stay wild |
| Interiors | Diner: a small tree with coloured bulbs in the corner behind the far booth, a few snowflakes on the glass, clear of the laundromat's sign. Motel room: a tiny tabletop tree beside the TV on the dresser. Apartment: a short string of small warm bulbs round the window, one card on the desk. Bulbs indoors are steady or dead, never fading (§12) |

**Never:** inflatables, light-up figures, reindeer or sleighs, Santa or any character, candy canes as decoration, nativity scenes or religious symbols, legible text (no MERRY CHRISTMAS), music, blinking or chasing lights, or snow globes. No brands, as everywhere (§9, §17).
