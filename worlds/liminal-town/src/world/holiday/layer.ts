import { DoubleSide, Group, Mesh, type ShaderMaterial, type Vector3 } from 'three';
import { flicker } from '../../engine/lights';
import { psxGlobals, psxMaterial, withRoomFog } from '../../engine/psx-material';
import type { Rect } from '../layout';
import { createRebuiltLayer, type RebuiltLayer } from '../rebuilt-layer';
import { roomFogShare } from '../room-fog';
import { toTexture } from '../textures';
import type { ZoneContext } from '../zones/zone';
import type { Models } from '../assets/models';
import { middleBulb } from './bulb';
import { CHRISTMAS } from './christmas';
import { Dressing, addPiece, type HolidayModels } from './pieces';
import { holidayPieces, type Bulb, type HolidayRules } from './scatter';
import { drawBulbs, drawDressing, drawTreeWindow } from './textures';

/** Every holiday there is, by its value in the Detail section's Holiday setting. */
const HOLIDAYS: Readonly<Record<string, readonly HolidayRules[]>> = { christmas: CHRISTMAS };

/**
 * The holiday layer (steps 6.1 and 6.2, DESIGN §18): built for the Holiday setting and the Clutter
 * slider, and built again whenever either moves. With Holiday off it's empty, and nothing it
 * would use has even been made, so the town is exactly the town without it.
 */
export interface HolidayLayer extends RebuiltLayer<[holiday: string, clutter: number]> {
  /**
   * Shows only the rooms this camera could see into, and fades the others' pieces with their
   * rooms. Call after `update`, every frame.
   */
  lookFrom: (camera: Vector3) => void;
}

/** The two groups of tired bulbs, each fading at its own times. */
const FADE_SEEDS = { 'fade-0': 6111, 'fade-1': 6128 } as const;

export function createHolidayLayer({ lights, params, models }: Pick<ZoneContext, 'lights' | 'params' | 'models'>): HolidayLayer {
  let made: ReturnType<typeof createSurfaces> | undefined;
  let kit: HolidayModels | undefined;

  /** Areas that aren't always shown, and what decides it. */
  const gated: { area: Group; seenFrom: (camera: Vector3) => boolean }[] = [];

  /** Each building's share of the fog, and what its indoor pieces are made of (D76). */
  const rooms = new Map<Rect | undefined, { fog: { value: number }; dressing: ShaderMaterial }>();
  const roomOf = (surfaces: ReturnType<typeof createSurfaces>, building: Rect | undefined) => {
    let room = rooms.get(building);
    if (!room) {
      const fog = building ? { value: psxGlobals.uIntFog.value } : psxGlobals.uIntFog;
      rooms.set(building, (room = { fog, dressing: withRoomFog(surfaces.dressingIndoors, fog) }));
    }
    return room;
  };

  const bulbMaterial = (surfaces: ReturnType<typeof createSurfaces>, state: Exclude<Bulb['state'], 'dead'>, roomFog?: { value: number }): ShaderMaterial => {
    // Unlit, a bulb is dull glass. The colour comes from its glow, which is all it gives:
    // it's never a light, so the 16 outdoor ones stay the street's (SPEC §6.3).
    // In a room it's darker still: close to the lamps, their light would wash its colour out.
    const material = roomFog
      ? withRoomFog(psxMaterial({ map: surfaces.bulbs, color: '#181818', interior: true }), roomFog)
      : psxMaterial({ map: surfaces.bulbs, color: '#4a4a4a' });
    lights.glow(material, (t01, out) => {
      const fade = state === 'steady' ? 1 : flicker.holidayFade(t01, params.loop, FADE_SEEDS[state]);
      out.setScalar(params.holidayLights * fade);
    });
    return material;
  };

  const layer = createRebuiltLayer<[holiday: string, clutter: number]>('holiday', lights, (group, holiday, clutter) => {
    gated.length = 0;
    const areas = HOLIDAYS[holiday];
    if (!areas) return;
    const surfaces = (made ??= createSurfaces());
    const pieces = (kit ??= holidayModels(models));
    const bulbs = {
      steady: bulbMaterial(surfaces, 'steady'),
      'fade-0': bulbMaterial(surfaces, 'fade-0'),
      'fade-1': bulbMaterial(surfaces, 'fade-1'),
    };
    for (const rules of areas) {
      const dressing = new Dressing();
      for (const piece of holidayPieces(rules, clutter)) addPiece(dressing, piece, pieces);
      // One group an area, so the ones past the fog's reach aren't drawn (D45).
      const area = new Group();
      area.name = `holiday-${rules.area}`;
      if (!dressing.plain.isEmpty) area.add(dressing.plain.build(surfaces.dressing));
      const room = roomOf(surfaces, rules.building);
      if (!dressing.indoors.plain.isEmpty) area.add(dressing.indoors.plain.build(room.dressing));
      if (!dressing.indoors.bulbs.isEmpty) area.add(dressing.indoors.bulbs.build(bulbMaterial(surfaces, 'steady', room.fog)));
      if (dressing.hasTreeWindow) area.add(dressing.treeWindows.build(surfaces.treeWindow));
      for (const state of ['steady', 'fade-0', 'fade-1'] as const) {
        if (!dressing.bulbs[state].isEmpty) area.add(dressing.bulbs[state].build(bulbs[state]));
      }
      for (const model of dressing.models) area.add(model);
      if (area.children.length > 0) group.add(area);
      if (rules.seenFrom) gated.push({ area, seenFrom: rules.seenFrom });
    }
  });
  return {
    ...layer,
    lookFrom: (camera) => {
      for (const { area, seenFrom } of gated) area.visible = seenFrom(camera);
      for (const [building, { fog }] of rooms) if (building) fog.value = roomFogShare(camera, building);
    },
  };
}

/** The tree and the bulb, from Kenney's Holiday Kit if it's there (D62). */
export function holidayModels(models: Pick<Models, 'imported' | 'place'>): HolidayModels {
  const strand = models.imported('holiday-lights')?.children[0];
  return {
    bulb: strand instanceof Mesh ? middleBulb(strand.geometry) : null,
    tree: () => models.place('holiday-tree'),
  };
}

/** Made once, the first time a holiday is turned on. */
function createSurfaces() {
  const dressing = { map: toTexture(drawDressing()), alphaTest: 0.5, twoSided: true, side: DoubleSide } as const;
  return {
    bulbs: toTexture(drawBulbs()),
    dressing: psxMaterial(dressing),
    dressingIndoors: psxMaterial({ ...dressing, interior: true }),
    treeWindow: psxMaterial({ map: toTexture(drawTreeWindow()), windows: true }),
  };
}
