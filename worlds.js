/* =====================================================================
 *  VIRTUAL WORLDS: the list of worlds on the map
 * =====================================================================
 *  This is the only file to edit when you add a world.
 *  Each entry becomes an island on the homepage map, in this order,
 *  along a snaking route (three per row). Add new worlds at the end
 *  and the existing islands stay where they are.
 *
 *  Fields
 *  ------
 *  id       Required. Short name with no spaces, e.g. 'dark-fantasy'.
 *  title    Name shown on the map and the Enter button.
 *  tagline  One line describing the world.
 *  project  The music project it's for (optional; hidden when empty).
 *  entry    Where the world lives, relative to this file:
 *             folder world:       'worlds/liminal-town/'   (needs index.html inside)
 *             single-file world:  'worlds/neon-coast.html'
 *           Leave it out and it defaults to the folder 'worlds/<id>/'.
 *  accent   The world's colour (hex). Tints its island and the side panel.
 *  icon     Landmark drawn on the island: 'lamp' | 'palm' | 'tower' | 'beacon' | 'peak'.
 *  status   'open' (default) | 'soon' (shown, but can't be entered) | 'hidden' (left off the map).
 *  map      Optional [x, y] to pin the island somewhere specific instead of the route.
 *           Islands are about 7 units apart; the first one sits at [0, 0].
 * ===================================================================== */

window.VIRTUAL_WORLDS = {
  title: 'Virtual Worlds',
  subtitle: 'Sets for music videos and loops',

  worlds: [
    {
      id: 'liminal-town',
      title: 'Liminal Town',
      tagline: 'One block on the night shift: sodium streetlights, an empty diner, rain on the glass.',
      project: '',
      entry: 'worlds/liminal-town/',          // folder world
      accent: '#e0954a',
      icon: 'lamp',
      status: 'open',
    },
    {
      id: 'neon-coast',
      title: 'Neon Coast',
      tagline: 'Neon signs along a shoreline after midnight.',
      project: '',
      entry: 'worlds/neon-coast.html',        // single-file world
      accent: '#ff4fa0',
      icon: 'palm',
      status: 'open',
    },
    {
      id: 'dark-fantasy',
      title: 'Dark Fantasy',
      tagline: 'Working title. Coming soon.',
      project: '',
      entry: 'worlds/dark-fantasy/',
      accent: '#8f7cff',
      icon: 'tower',
      status: 'soon',                         // switch to 'open' once its files are in place
    },
  ],
};
