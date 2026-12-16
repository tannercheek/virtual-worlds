# Liminal Town

A small, empty, PS1-style 3D town that runs in your browser. It's for rendering stills and seamless loops for YouTube videos.

It's one of the worlds on the Virtual Worlds site (https://tannercheek.github.io/virtual-worlds/), and it also runs on your own computer. This folder is `worlds/liminal-town/` in the virtual-worlds repo.

The app is built in small steps, listed in [PLAN.md](PLAN.md). Right now it shows a test picture, with brick and concrete boxes in fog, and a side panel with the saving options.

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

## Saving

Everything the app saves is a normal download, so it lands in your **Downloads** folder:

- A **still** is one PNG. Its settings are stored inside the picture, so nothing else needs keeping.
- A **loop** is one `.zip`. Double-click it to get the folder of frames and its `README.txt` for DaVinci Resolve. (Loops arrive in step 1.10.)

Post them, then delete them whenever you like. The app needs nothing from Downloads.

**Your own shots and moods** stay in the browser. The website and `npm run dev` each keep their own copy, and so does each browser. To bring them across, or to keep a safety copy:

1. In the side panel, click **Back up**. A `liminal-town-presets_<date>.json` file downloads.
2. In the other place, click **Restore…** and pick that file. Its shots and moods are added. Where both have the same one, the file's wins. Nothing else is removed.

## Publish to the website

Push to `main` on GitHub, and GitHub builds and publishes the whole site, this world included. Follow it on the repo's **Actions** tab: a green tick means it's live. If a check fails, nothing is published, and the site keeps its last good version.

To see the website version before pushing:

```
npm run preview
```

This builds the whole Virtual Worlds site the way GitHub does, and opens Liminal Town in it (usually http://localhost:4173/worlds/liminal-town/). The "Worlds" link at the top left goes back to the map, as it will online.

## Use your own textures (optional)

The app draws all its own textures, but you can replace any of them with a PNG:

1. Run `npm run shots`, then open `tests/artifacts/textures.png` to see every texture and its name.
2. Make a PNG 16, 32, 64 or 128 pixels wide and tall. Signs can be wider than they are tall, to match the shape on the sheet.
3. Save it in `assets/textures/` with exactly the same name, including capital letters, such as `redBrick.png`. If the app is open, it refreshes by itself.

To get the original back, take your PNG out of the folder. If a PNG's name doesn't match a texture, or the file won't open, the app keeps its own texture and puts a warning in the browser's console.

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
| `npm run shots` | Saves screenshots to `tests/artifacts/` |

`npm run build` makes the finished files for the website in `dist/`. You don't need it yourself: publishing and `npm run preview` both run it for you.
