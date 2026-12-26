# Liminal Town

A small, empty, PS1-style 3D town that runs in your browser. It exists to make pictures: stills, and short **seamless loops** to finish in DaVinci Resolve and post on YouTube.

It's one of the worlds on the Virtual Worlds site (https://tannercheek.github.io/virtual-worlds/), and it also runs on your own computer. This folder is `worlds/liminal-town/` in the virtual-worlds repo.

There's no gameplay. You pick a place (a **shot**), pick a **mood**, adjust the weather and the look with sliders, then save a still or export a loop.

## Contents

- [What you need](#what-you-need) · [Install](#install-first-time-only) · [Run](#run-the-app)
- [Moving around](#moving-around) · [Shots](#shots) · [Moods](#moods)
- [The settings](#the-settings) · [Saving a still or a loop](#saving-a-still-or-a-loop)
- [Posting to social media](#posting-to-social-media-frame-guides)
- [From the loop to YouTube (DaVinci Resolve)](#from-the-loop-to-youtube-davinci-resolve)
- [Your shots and moods: back up and restore](#your-shots-and-moods-back-up-and-restore)
- [Adding model packs](#adding-model-packs-optional) · [Your own textures](#use-your-own-textures-optional)
- [Publish to the website](#publish-to-the-website) · [Run the tests](#run-the-tests) · [Speed](#speed)
- [The other documents](#the-other-documents)

## What you need

- **Node.js** 22.12 or newer on the 22 line, any 24, or 26 and newer: https://nodejs.org
- A current version of **Safari**, **Chrome** or **Edge**

## Install (first time only)

Open Terminal in this folder and run:

```
npm install
```

You need the internet for this step, but not to run the app afterwards.

## Run the app

```
npm run dev
```

Open the address it prints (usually http://localhost:5173). To stop the app, press **Ctrl + C** in Terminal.

Or skip all of this and open the website version from the Virtual Worlds map: select Liminal Town and click Enter.

## Moving around

- **Drag** in the picture to look around.
- **W A S D** to move, **Q / E** to go down and up, hold **Shift** to go faster.
- **Arrow keys** to turn and tilt. The **scroll wheel** moves forwards and backwards.

### Walking

Press **V** to walk instead of fly, and again to fly. (The same choice is at the top of the **Camera** section.)

- You stay at eye height, follow the hills, kerbs and stairs, and stop at walls, fences, trees and parked cars. **Shift** runs.
- **Space** jumps, high enough to get onto a bench, a picnic table or a car's hood, but not over a fence. Walk off the edge to get down. (While you're walking, **P** plays and pauses instead.)
- Walk straight at the door to go into the **diner**, the **laundromat**, the **gas station store**, the **motel's room 1** and the **school**. The door swings open as you come near and shuts once you've gone. The apartment is four floors up with no stairs: open one of its shots to get in.
- Pressing V over a building puts you outside its door. Pressing it to fly again leaves the camera where it is.
- Saving a view, stills and loops work as they do when flying. The slight bob as you walk is never in a saved picture. A door standing open is, in a still or a loop you export while walking. Opening a shot, or flying, shuts it.

Other keys:

| Key | What it does |
|---|---|
| **P** | Play or pause the loop |
| **Space** | The same when flying. When walking, jump |
| **H** | Hide the panels (and the "Worlds" link), for a clean view |
| **M** | Open or close the town map |
| **V** | Walk or fly |
| **F** | Show or hide a small readout: frames per second, draw calls, triangles, lights in use |

Keys are ignored while you're typing in a box (a name, say).

### The town map

Press **M** for the whole town from above, with an orange mark for every shot (your own are pale). The pointed side of a mark shows which way its camera looks, and the ring shows where you are.

- **Click a spot** to go there, at eye height and looking the same way as before. If a car or a tree is in the way, you land a step beside it.
- **Click a building** to land outside its door, facing it. At the motel, that's the door of the room you clicked.
- **Click a mark** to open its shot, the same as clicking its thumbnail. Hold the mouse over it to see the name.
- **Scroll** (or **+** and **−**) to zoom, **drag** to move the map. **M**, **Esc** or **Close** shuts it.

The map is always in plain daylight, whatever the mood, and never shows in a still or a loop. Hidden shots have no mark. The Model check, Prop gallery and Water check areas are far outside town, so their shots are only in the Shots list. The map doesn't open during an export.

## Shots

A **shot** is a saved camera position. The **Shots** section of the side panel works like this:

1. Choose an **area** from the dropdown. Below it is a grid of thumbnails, one per shot in that area.
2. Click a thumbnail to jump there. The shot you opened last also shows in a strip above the grid.
3. **Save this view** adds wherever the camera is now as "View 1", "View 2", … in the area being shown. It keeps the mood, the person and the camera move you have on.
4. Every shot can be **renamed** (✎), given a **default mood** (opening the shot then applies it), given a **camera move** (**Keep this move**), and **moved** within its area (◀ ▶, or drag its thumbnail). Your own shots can be deleted with ×.
5. Deleting a built-in shot only hides it: **Show N hidden** (N is how many) brings them back. Built-ins you've changed show **Reset**, which puts them back as shipped.

Thumbnails are drawn the first time you open an area, then kept in your browser. They redraw by themselves when a shot's view or mood changes.

### The areas

The town has nine areas joined by roads (Main St / Route 9, Elm St, Lake Rd, Maple Ct), with forest all round and a lake to the north. Each has at least three built-in shots.

| Area | What's there |
|---|---|
| **Downtown** | Main Street shops, the diner (with an interior to look into), a walk-in laundromat, back alleys, a closed bank, a hall, a car park, a signal and power lines |
| **Gas station** | A canopy of fluorescent tubes over four pumps, a walk-in store (shelves, coolers, a counter), a payphone, an ice chest |
| **Motel** | An L of twelve rooms, a neon VACANCY sign, and room 1 to look into: a bed, a flickering TV |
| **Apartments** | Four five-storey blocks round a courtyard, with a 4th-floor apartment (desk, CRT, lamp) |
| **Park** | A two-lobed pond with a footbridge, a gazebo, globe lamps, benches, a trail head |
| **Suburbs** | 21 houses along Main St and Maple Ct, with porch lamps, fences, a basketball hoop and a cul-de-sac |
| **School** | A brick school and gym with a walk-in hallway (lockers, a lobby, one open classroom), a flagpole, a car park, a chalked field with bleachers |
| **Forest** | A trail, the power-line cut, an old yard lamp and a rotting bench |
| **Lakeside** | A wet pad at the end of Lake Rd, a low wall, an old car, and the lake |

Three more areas sit far outside the town, hidden by fog, and are for checking things rather than for pictures: **Prop gallery** (every street prop on a grid), **Model check** (each imported model beside its stand-in) and **Water check** (a pond with lamps).

### A person in the picture

One person can stand or sit anywhere in town. There's nobody by default, and no mood changes that.

1. In the **Person** section, press **Place person**, then click where he should be.
2. Hold and drag to turn him, or press ← →. Click again to move him. WASD still moves the camera.
3. Choose **Person** (a man in a hoodie or in a suit) and **Pose** (standing, hands in pockets, looking up, sitting). To seat him, choose **Sitting**, then click the seat of a bench or chair, or the top of a low wall.
4. Choose how he's **Resting**: **Breathing** (how he starts), **Shifting his weight** from foot to foot, or **Still**. Sitting, he only breathes. Loops of 8 s or more give the slowest, calmest movement.
5. Press **Done** or Esc, then **Save this view**. The shot keeps who he is, his place, facing, pose and how he rests, and so does the backup.

To take him out, set **Person** to **Nobody**. The lakeside overlook keeps a place for him at its wall: choose a person there and he appears.

## Moods

A **mood** is a preset of light, fog, weather and colour. Click one in **Atmosphere**, then change anything you like. A mood only changes the settings it lists, so choosing a new one never keeps leftovers from the last.

| Mood | Feel |
|---|---|
| **Sodium night** | The default: orange street lamps, dark blue sky |
| **Rain, late** | Wet streets, steady rain |
| **Snow night** | Falling snow, settled on the ground |
| **Blue hour** | Dusk, with lit windows |
| **Mercury vapor** | Cold green-white lamps |
| **Overcast day** | Flat grey daylight |
| **White fog** | Thick pale fog, low mist |
| **Purple haze** | Soft violet dusk (after reference 3) |
| **Cold snow** | Heavy snow with warm windows (reference 1) |
| **Amber dusk rain** | Wet amber horizon over the lake (reference 2) |
| **Warm window** | A warm lit room against a cold night (reference 4) |
| **Christmas Eve** | A dark, snowy night with warm lamps and windows. It doesn't switch the decorations on: that's **Detail → Holiday** |

**Save as mood…** keeps the current settings under a name you type. Your own moods can be deleted; the built-in ones can't. **Copy settings** and **Paste settings** move the whole set of settings (and the camera) between shots or browsers as text.

## The settings

Everything in the side panel's sections. **Expand all** and **Collapse all**, at the top, open or fold them all at once. Hover or drag a slider to see it work:

- **Atmosphere:** fog density and colour, sky colour, horizon glow, ambient and moon/sun light, ground mist and its height.
- **Weather:** rain, snow, snow on the ground, wet streets, wind, lightning, drops on window glass.
- **Lights:** streetlight colour, strength and flicker; lit windows; interior lights and flicker; signs; holiday lights.
- **Detail:** **Clutter** (cracks, stains, puddles, leaves, litter, weeds and extra props, from none at 0 up to a lot at 1) and **Holiday**.
- **Person:** who's in the picture, his pose, how he rests and which way he faces, and **Place person**.
- **PSX look:** render resolution, vertex wobble, texture warp, colour depth, dither, grain, vignette, saturation, contrast, brightness and black lift.
- **Camera:** field of view, camera move, move amount, moves per loop.
- **Loop & export:** loop length, frame rate, animation step, output size, and the saving buttons.

Everything animated (rain, snow, flicker, wind, water, the radio mast's beacon) repeats exactly over the loop length, so a loop never jumps.

**Lightning** adds far-off flashes at fixed moments in the loop: the higher the slider, the more of them, up to about one every 4 seconds. Any amount above 0 gives at least one. Choosing a built-in mood turns it off. The same flashes come round every loop, so a longer loop (15 or 20 s) hides the repeat better. The app makes no sound, so add thunder in Resolve.

**Animation step** makes motion choppy, like a PS1 game: at 2, 3 or 4, each picture is held for that many frames. The video keeps its normal frame rate, so nothing changes in Resolve. At 24 fps it works with every loop length. At 30 fps, 3 always works, 2 needs a whole number of seconds and 4 an even number; if it doesn't fit, **Export loop** says which length to use.

### Camera moves

**Camera → Camera move** moves the camera during the loop and brings it back exactly to where it started, so the loop still repeats without a jump: **Handheld drift** (barely moving, as if held by hand), **Dolly in and back**, **Truck side to side**, **Orbit swing** and **Crane up and back**. **Move amount** sets how far it goes and **Moves per loop** how many times. For a slower move, use a longer loop.

- The move belongs to the shot. Click **Keep this move** in the strip above the thumbnails, and the shot opens with it from then on. Shots without one open with the camera still.
- Near walls the move is made smaller, so the camera never goes through them. A line under the sliders says when that happens.
- You can still fly around while it's on. **Save this view** saves where the camera stands, not where the move has it.

### Christmas

Set **Detail → Holiday** to **Christmas** for a few quiet decorations. Outdoors: wreaths, short strings of bulbs, garlands on lamp posts, a small tree in a window. Indoors: a tree and paper snowflakes in the diner, a tiny tree beside the motel's TV, a string round the apartment's window and a card on its desk. A few always show, and more come in as you raise **Clutter**. **Lights → Holiday lights** sets how bright the bulbs are. The setting stays as it is when you change shots or moods, so remember to turn it off again. A few bulbs outdoors fade slowly (indoors they're steady); in loops shorter than about 5 seconds they stay steady.

## Saving a still or a loop

Everything the app saves is a normal download, so it lands in your **Downloads** folder:

- A **still** is one PNG. Its settings are stored inside the picture, so nothing else needs keeping.
- A **loop** is one `.zip`. Double-click it to get a folder of numbered frames (`frame_00000.png`, …), a `render.json` of the settings and a `README.txt` with the Resolve steps.

**Save still** (under the picture) saves the frame you're looking at. **Export loop** makes every frame of the loop, using the loop length, frame rate and output size from **Loop & export**. A line along the bottom of the picture shows progress, and **Cancel** stops it without downloading anything. While it runs, the panels and camera wait. A toast shows the file's name when it's done.

Sizes: **3840 × 2160** (default) or **1920 × 1080**. The app draws a small picture (270 pixels tall by default) and enlarges it by a whole number, so the pixels stay perfect squares. A 6 s loop at 4K is about 35–50 MB.

Files are named with the date and time, the shot (or `view` if you've moved away from every shot) and the mood, e.g. `2026-12-16_143005_diner-booth_rain-late_6s_24fps_3840x2160.zip`.

Post them, then delete them whenever you like. The app needs nothing from Downloads.

## Posting to social media (frame guides)

Social apps often crop a picture. To line a shot up for that, pick a shape in the **Frame guide** menu under the picture: **9:16**, **4:5**, **1:1** or **4:3**. Faint lines show what a centred crop of that shape keeps. They're only there to help you aim: stills, loops and thumbnails never contain them, and the video itself stays 16:9, so you crop it in Resolve. The guide stays as you set it while you change shots and moods, and **H** hides it with the panels.

For vertical posts, export at **3840 × 2160**. A 9:16 crop of that is 1215 × 2160, against only 608 × 1080 from a 1080p export.

## From the loop to YouTube (DaVinci Resolve)

1. Make the Resolve project with a timeline at **3840 × 2160** (or 1920 × 1080 if you exported that) and the **same frame rate** as the export.
2. Double-click the `.zip` to get its folder. On the **Media** page, open that folder in Media Storage. If the frames show as separate stills, use the **three-dot menu** in Media Storage and switch to showing **image sequences**. Then drag the sequence into the Media Pool as **one clip**.
3. Put the clip on the timeline and **duplicate it end to end** as many times as you need. The joins are invisible.
4. Add overlays (rain, snow, dust, titles) on tracks above it.
5. **Deliver** as H.264 or H.265 MP4 at 3840 × 2160, BT.709, at the timeline's frame rate. Upload to YouTube at 4K: the larger source keeps the pixels and grain crisp after YouTube re-encodes it.

Resolve should never need to resize anything. If it asks, the timeline size doesn't match the export.

## Your shots and moods: back up and restore

Your own shots and moods (and any shots you've hidden, renamed or reordered) stay in the browser. The website and `npm run dev` each keep their own copy, and so does each browser. To bring them across, or to keep a safety copy:

1. In the side panel, click **Back up**. A `liminal-town-presets_<date>.json` file downloads.
2. In the other place, click **Restore…** and pick that file. Its shots and moods are added. Where both have the same one, the file's wins. Nothing else is removed. A file that isn't a backup is refused with a message.

Clearing your browser's data erases your shots and moods, so back up now and then.

## Adding model packs (optional)

The town works without any downloaded models: everything has a procedural stand-in made in code. CC0 packs make cars, furniture and some trees look richer.

1. Download a pack from the list in SPEC §10. Priority 1 are Kenney's **Car Kit**, **Furniture Kit** and **Nature Kit**.
2. **Unzip it as it is** into `assets/models/kenney/<pack>/`, for example `assets/models/kenney/car-kit/`. A folder like `kenney_car-kit` also works.
3. Run `npm run assets:report`. It rewrites `assets/ASSETS.md`: every model used, its pack, where it came from and its licence (all CC0).
4. Reload the app. Models are recoloured and resized to fit the town's look automatically. The **Model check** area shows each beside its stand-in.

Only CC0 packs are allowed. Remove a pack's folder to go back to the stand-ins. To show a pack on the website, its files must be committed to git (only the files the town uses are published). This project keeps only the files in use, plus each pack's licence, so to try another model from a pack, download that pack again.

## Use your own textures (optional)

The app draws all its own textures, but you can replace any of them with a PNG:

1. Run `npm run shots`, then open `tests/artifacts/textures.png` to see every texture and its name.
2. Make a PNG 16, 32, 64 or 128 pixels wide and tall. Signs can be wider than they are tall, to match the shape on the sheet.
3. Save it in `assets/textures/` with exactly the same name, including capital letters, such as `redBrick.png`. If the app is open, it refreshes by itself.

To get the original back, take your PNG out of the folder. If a PNG's name doesn't match a texture, or the file won't open, the app keeps its own texture and puts a warning in the browser's console.

## Publish to the website

Push to `main` on GitHub, and GitHub builds and publishes the whole site, this world included. Follow it on the repo's **Actions** tab: a green tick means it's live. If a check fails, nothing is published, and the site keeps its last good version.

To see the website version before pushing:

```
npm run preview
```

This builds the whole Virtual Worlds site the way GitHub does, and opens Liminal Town in it (usually http://localhost:4173/worlds/liminal-town/). The "Worlds" link at the top left goes back to the map, as it will online.

If Safari still shows an old version after a publish, reload once.

## Run the tests

The browser tests use their own copy of Chromium. Install it once, and again whenever the Playwright version changes:

```
npx playwright install --only-shell chromium
```

Then:

| Command | What it does |
|---|---|
| `npm run check` | Runs the three checks below |
| `npm run typecheck` | Checks the code for type mistakes |
| `npm test` | Runs the quick unit tests |
| `npm run e2e` | Opens the app in a hidden browser and tests it |
| `npm run shots` | Saves screenshots and contact sheets to `tests/artifacts/` |
| `npm run perf` | Measures speed with your own graphics card and writes `tests/artifacts/perf.md` (needs `npx playwright install chromium` once) |
| `npm run assets:report` | Rewrites `assets/ASSETS.md` from the model packs |
| `npm run build` | Makes the finished files for the website in `dist/`. You don't need it yourself: publishing and `npm run preview` both run it |

## Speed

Measured on an Apple M2 Pro (`tests/artifacts/perf.md`): every built-in shot plays at 60 fps, none draws more than about 310 objects or 300k triangles, 4K loops export at about 17 frames per second, and the page shows its first picture in under a second.

## The other documents

| File | What's in it |
|---|---|
| [SPEC.md](SPEC.md) | What the app does and how, plus the log of every decision |
| [DESIGN.md](DESIGN.md) | How it must look: colours, moods, scale, detail, area briefs |
| [PLAN.md](PLAN.md) | The build order and what's been checked |
| [CLAUDE.md](CLAUDE.md) | The working rules for Claude when it changes the code |
| `assets/ASSETS.md` | Which model files are used and their licences (generated) |
