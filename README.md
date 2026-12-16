# Virtual Worlds

A home for my renderable worlds. Set up shots and render clips.

```
virtual-worlds/
├── index.html            the map (homepage)
├── worlds.js             ← the list of worlds; the only file you edit to add one
├── assets/
│   ├── portal.css
│   └── portal.js         draws the map from worlds.js
├── shared/
│   └── world-kit.js      optional include for worlds (back link + downloads)
├── worlds/
│   ├── liminal-town/     a built world (Vite + TypeScript, has a package.json)
│   └── neon-coast/       a folder world (prototype; becomes a built world)
├── scripts/
│   └── build-site.mjs    builds the site the way GitHub Pages publishes it
└── .github/workflows/
    └── pages.yml         publishes the site on every push to main
```

## Add a world

A world can be **a folder** or **a single HTML file**. Both work the same way.

**Folder** (use this when the world has extra files like textures, models, audio or scripts)

1. Make `worlds/<name>/` and put the world's main page in it as `index.html`, with its other files alongside.
2. Add an entry to `worlds.js` with `entry: 'worlds/<name>/'`.

**Single file**

1. Drop the file in as `worlds/<name>.html`.
2. Add an entry to `worlds.js` with `entry: 'worlds/<name>.html'`.

**Built world** (a project with its own build step, such as Vite)

1. Make `worlds/<name>/` with a `package.json` whose `npm run build` writes the finished site into `dist/` (with `dist/index.html`). If it has `typecheck` or `test` scripts, they run first, and a failure stops the publish.
2. Build with relative paths (for Vite, `base: './'`), because the world is served from `worlds/<name>/`.
3. Add an entry to `worlds.js` with `entry: 'worlds/<name>/'`.

Only the built `dist/` is published. The world's source files stay in the repo but aren't put on the site.

The entry in `worlds.js`:

```js
{
  id: 'dark-fantasy',
  title: 'Dark Fantasy',
  tagline: 'One line about the world.',
  project: 'Which music project it belongs to',  // optional
  entry: 'worlds/dark-fantasy/',                  // or 'worlds/dark-fantasy.html'
  accent: '#8f7cff',                              // tints its island and the side panel
  icon: 'tower',                                  // lamp | palm | tower | beacon | peak
  status: 'open',                                 // open | soon | hidden
},
```

New worlds go at the end of the list, and the map gives each one a new island along the route. Islands already on the map stay put. To place an island yourself, add `map: [x, y]`. Islands are about 7 units apart, and the first one sits at `[0, 0]`.

`status: 'soon'` puts a hatched, unlit island on the map that can't be entered yet. Use it for worlds you're still building.

If a world's files aren't where its `entry` says, the side panel shows a warning when the site is served over http(s), for example on GitHub Pages or a local server.

## The world kit (recommended for every world)

Add one line to the world's `<head>`, before its other scripts:

```html
<!-- folder world: worlds/<name>/index.html -->
<script src="../../shared/world-kit.js"></script>

<!-- single file: worlds/<name>.html -->
<script src="../shared/world-kit.js"></script>
```

It does two things:

- **Makes Save / Export work off Claude.** Worlds built as Claude artifacts save files through `window.claude.use('downloads')`, which only exists inside Claude. Without the kit, "Export loop" on GitHub Pages just shows "Downloads aren't available". The kit provides the same call as a normal browser download. Inside Claude it does nothing.
- **Adds a "Worlds" link back to the map** in the top-left corner. It fades when the mouse is still and hides when the world hides its panels (the H key). Turn it off with `data-back="off"` on the script tag.

## Preview locally

Double-click `index.html` and it opens from disk. Worlds that load three.js or other code from a CDN still need an internet connection.

To match GitHub Pages exactly (including the missing-files check), serve the folder instead:

```
cd virtual-worlds
python3 -m http.server 8000
```

Then open http://localhost:8000.

A built world doesn't run from its source folder like this. To see the site exactly as it will be published, built worlds included, build it first:

```
node scripts/build-site.mjs --quick
cd _site
python3 -m http.server 8000
```

`--quick` skips the checks, and installs that are already done. Inside a built world, `npm run preview` does all of this and opens the world. `_site/` is never committed.

## Publish on GitHub Pages

The site is published by a GitHub Actions workflow (`.github/workflows/pages.yml`) every time you push to `main`:

1. It runs `scripts/build-site.mjs`. Plain worlds are copied as they are. Built worlds are installed, checked and built.
2. If everything passes, it publishes the result to `https://<you>.github.io/virtual-worlds/`. If anything fails, nothing is published and the live site keeps its last good version.

To follow a publish, open the repo's **Actions** tab. A green tick means it's live, usually within a few minutes. A red cross means something failed: click it to see which step and why. **Run workflow** on that tab publishes again without a new push.

One-time setup: in the repo, go to **Settings → Pages**, and under **Build and deployment → Source**, choose **GitHub Actions**.

On a free GitHub plan, Pages only works for public repos. Private repos need a paid plan.

## Keys on the map

- Arrow keys: move between islands
- Enter: go into the selected world
- 1–9: jump to a world
- Click an island to select it. Click it again or double-click it to go in.
