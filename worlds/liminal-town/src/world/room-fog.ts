import { Mesh, ShaderMaterial, type Material, type Object3D } from 'three';
import { psxGlobals, withRoomFog } from '../engine/psx-material';
import { distanceToRect, type Rect } from './layout';
import type { ZoneContext } from './zones/zone';

/**
 * How a lit room fades when you look into it from outside (D75, D76). Rooms get about a fifth of
 * the fog (SPEC §6.3), which is right from inside. But from across a road that left the lit
 * window hanging in White fog with no building round it. So the air outside counts too, the more
 * of it there is, up to a limit that still lets the window glow softly at night.
 */

/** Seen from outside, the most of the fog a room takes, and about how far in its middle is. */
const FOG_FROM_OUTSIDE = 0.45;
const DEPTH = 4;

/** A building's outline, and the most of the fog its rooms take if it isn't the usual share. */
export interface RoomBuilding extends Rect {
  mostFog?: number;
}

/** How much of the fog a room in this building gets, seen from here. */
export function roomFogShare({ x, z }: { x: number; z: number }, building: RoomBuilding): number {
  const indoors = psxGlobals.uIntFog.value;
  const outside = distanceToRect(x, z, building);
  return Math.min((outside + indoors * DEPTH) / (outside + DEPTH), building.mostFog ?? FOG_FROM_OUTSIDE);
}

/** A room's own share of the fog, kept up to date for its materials. */
export function followRoomFog(ctx: Pick<ZoneContext, 'onFrame'>, building: RoomBuilding): { value: number } {
  const fog = { value: psxGlobals.uIntFog.value };
  ctx.onFrame((_, eye) => (fog.value = roomFogShare(eye, building)));
  return fog;
}

/**
 * The same context, but whatever indoor thing is added through it fades with this building. It
 * works on what's added, not on a list of materials, so furniture and props that rooms share
 * can't be forgotten and left floating. Outdoor surfaces pass through untouched.
 */
export function fadingRoom(ctx: ZoneContext, building: RoomBuilding): ZoneContext {
  const fog = followRoomFog(ctx, building);
  // One copy each, so what shared a material before still merges into one draw call.
  const copies = new Map<Material, Material>();
  const faded = (material: Material): Material => {
    if (!(material instanceof ShaderMaterial) || material.uniforms.uInterior?.value !== 1) return material;
    let copy = copies.get(material);
    if (!copy) copies.set(material, (copy = withRoomFog(material, fog)));
    return copy;
  };
  return {
    ...ctx,
    add: (...objects: Object3D[]) => {
      for (const object of objects) {
        object.traverse((part) => {
          if (!(part instanceof Mesh)) return;
          const material = part.material as Material | Material[];
          part.material = Array.isArray(material) ? material.map(faded) : faded(material);
        });
      }
      ctx.add(...objects);
    },
  };
}
