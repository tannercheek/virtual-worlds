# Virtual Worlds

A home for my renderable worlds: virtual sets for music videos and loops. The homepage is an overworld map. Every world is an island; pick one and go in to set up shots and render clips.

No build step and no dependencies. It's plain HTML, CSS and JS, so it runs on GitHub Pages or straight from your disk.

```
virtual-worlds/
├── index.html            the map (homepage)
├── worlds.js             ← the list of worlds; the only file you edit to add one
├── assets/
│   ├── portal.css
│   └── portal.js         draws the map from worlds.js
├── shared/
│   └── world-kit.js      optional include for worlds (back link + downloads)
└── worlds/
    ├── liminal-town/     a folder world
    │   └── index.html
    └── neon-coast.html   a single-file world
```

## Add a world

A world can be **a folder** or **a single HTML file**. Both work the same way.

**Folder** (use this when the world has extra files like textures, models, audio or scripts)

1. Make `worlds/<name>/` and put the world's main page in it as `index.html`, with its other files alongside.
2. Add an entry to `worlds.js` with `entry: 'worlds/<name>/'`.

**Single file**

1. Drop the file in as `worlds/<name>.html`.
2. Add an entry to `worlds.js` with `entry: 'worlds/<name>.html'`.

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

## Publish on GitHub Pages

1. On github.com, create a new repository called `virtual-worlds`. Leave "Add a README" unticked, because this one is already here.
2. Upload these files, either by dragging the folder's contents into "uploading an existing file" on the empty repo page, or with git:
   ```
   cd virtual-worlds
   git init -b main
   git add .
   git commit -m "Virtual Worlds portal"
   git remote add origin https://github.com/<you>/virtual-worlds.git
   git push -u origin main
   ```
3. In the repo, go to **Settings → Pages**. Under **Build and deployment → Source**, choose **Deploy from a branch**, then pick **main** and **/ (root)**, and click **Save**.
4. After a minute or so the site is live at `https://<you>.github.io/virtual-worlds/`.

On a free GitHub plan, Pages only works for public repos. Private repos need a paid plan. The `.nojekyll` file tells Pages to serve the files exactly as they are. If a drag-and-drop upload skips it (hidden files often don't get dragged), nothing breaks.

## Keys on the map

- Arrow keys: move between islands
- Enter: go into the selected world
- 1–9: jump to a world
- Click an island to select it. Click it again or double-click it to go in.
