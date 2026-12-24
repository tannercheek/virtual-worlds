import { DoubleSide, Mesh, PlaneGeometry, type ShaderMaterial, type Texture } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import type { Params } from '../../state/params';
import { FACING_NORMAL, type Facing } from '../kit';
import { toTexture } from '../textures';
import type { FlatDecal, Scattered, WallDecal, WeedTuft } from './scatter';
import { DECAL_ATLAS, DECAL_TEXTURES, drawDecalTexture, type DecalTextureName } from './textures';

export * from './scatter';
export { DECAL_ATLAS, DECAL_TEXTURES, drawDecalTexture, type DecalTextureName } from './textures';

/** Puddles shine this much more than the wet street round them, and go darker. */
const PUDDLE_SHINE = 2.2;

/**
 * The decals' materials (step 2.5). Made once for the whole town, after every other material,
 * so the ones before keep the order they're drawn in. Flat decals take wet and snow like the
 * ground under them, so they darken in the rain and vanish under snow with it.
 */
export function createDecalMaterials() {
  const tex = Object.fromEntries(DECAL_TEXTURES.map((name) => [name, toTexture(drawDecalTexture(name))])) as Record<
    DecalTextureName,
    Texture
  >;
  const flat = (map: Texture, color?: string) => psxMaterial({ map, color, alphaTest: 0.5, wet: true });
  const puddle = psxMaterial({ map: tex.puddle, alphaTest: 1, wet: true });
  // The wet path is the reflection (SPEC §6.5): a puddle is just a lot wetter than the street.
  const wetable = puddle.uniforms.uWetable;
  if (wetable) wetable.value = PUDDLE_SHINE;
  return {
    /** DESIGN §4.3's asphalt crack colour. */
    crackAsphalt: flat(tex.crack, '#222223'),
    /** Between the sidewalk's joint lines and its cracks. */
    crackConcrete: flat(tex.crack, '#4a4844'),
    oil: flat(tex.oil),
    puddle,
    leaves: flat(tex.leaves),
    litter: flat(tex.litter),
    weeds: psxMaterial({ map: tex.weeds, alphaTest: 0.5, twoSided: true, side: DoubleSide }),
    poster: psxMaterial({ map: tex.poster, alphaTest: 0.5 }),
    stain: psxMaterial({ map: tex.stain, alphaTest: 0.5 }),
  };
}

export type DecalMaterials = ReturnType<typeof createDecalMaterials>;

/**
 * Puddles show only when the street is wet (SPEC §6.5), and spread further the wetter it is:
 * the alpha test reads the depth stored in the puddle texture. A static setting, so loops
 * still close.
 */
export function updateDecals(m: DecalMaterials, params: Params): void {
  m.puddle.visible = params.wet > 0;
  const test = m.puddle.uniforms.uAlphaTest;
  if (test) test.value = 1 - 0.92 * params.wet;
}

/** Rescales a plane's 0–1 UVs to one cell of its atlas, half a texel in from every side. */
function toCell(geometry: PlaneGeometry, name: DecalTextureName, variant: number): PlaneGeometry {
  const { width, height, columns, rows } = DECAL_ATLAS[name];
  const column = variant % columns;
  const row = Math.floor(variant / columns) % rows;
  const [insetU, insetV] = [0.5 / width, 0.5 / height];
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = (column + uv.getX(i)) / columns;
    const v = (row + uv.getY(i)) / rows;
    uv.setXY(
      i,
      Math.min(Math.max(u, column / columns + insetU), (column + 1) / columns - insetU),
      Math.min(Math.max(v, row / rows + insetV), (row + 1) / rows - insetV),
    );
  }
  return geometry;
}

/** The material for a flat decal on a surface: cracks are tinted to suit what they're in. */
function flatMaterial(m: DecalMaterials, decal: FlatDecal): ShaderMaterial {
  switch (decal.kind) {
    case 'crack':
      return decal.surface.startsWith('road') || decal.surface === 'alley' || decal.surface === 'lot' || decal.surface.endsWith(':asphalt')
        ? m.crackAsphalt
        : m.crackConcrete;
    case 'oil':
      return m.oil;
    case 'puddle':
      return m.puddle;
    case 'leaves':
      return m.leaves;
    case 'litter':
      return m.litter;
  }
}

/** Short edges, so the vertex lighting (and a puddle's highlight) reads across it. */
const FLAT_EDGE = 0.8;
const PUDDLE_EDGE = 0.3;

function flatMesh(m: DecalMaterials, decal: FlatDecal): Mesh {
  const edge = decal.kind === 'puddle' ? PUDDLE_EDGE : FLAT_EDGE;
  const pieces = (size: number) => Math.max(1, Math.ceil(size / edge));
  const plane = new PlaneGeometry(decal.length, decal.width, pieces(decal.length), pieces(decal.width));
  const geometry = toCell(plane, decal.kind, decal.variant).rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, flatMaterial(m, decal));
  mesh.position.set(decal.x, decal.y, decal.z);
  mesh.rotation.y = decal.turn;
  mesh.name = decal.kind;
  return mesh;
}

/** How far wall decals stand off their wall: the least gap (CLAUDE.md gotchas), and a bit. */
export const WALL_LIFT = 0.02;

const TURN: Record<Facing, number> = { pz: 0, nz: Math.PI, px: Math.PI / 2, nx: -Math.PI / 2 };

function wallMesh(m: DecalMaterials, decal: WallDecal): Mesh {
  const geometry = toCell(new PlaneGeometry(decal.width, decal.height, 1, Math.ceil(decal.height / 1.6)), decal.kind, decal.variant);
  const mesh = new Mesh(geometry, decal.kind === 'poster' ? m.poster : m.stain);
  const [nx, , nz] = FACING_NORMAL[decal.facing];
  const northSouth = decal.facing === 'pz' || decal.facing === 'nz';
  const x = northSouth ? decal.along : decal.at + nx * WALL_LIFT;
  const z = northSouth ? decal.at + nz * WALL_LIFT : decal.along;
  mesh.position.set(x, decal.up, z);
  mesh.rotation.y = TURN[decal.facing];
  mesh.name = decal.kind;
  return mesh;
}

/** Two cut-out cards crossing in an X, so a tuft has some body from any side. */
function weedMeshes(m: DecalMaterials, tuft: WeedTuft): Mesh[] {
  return [-0.35, 0.35].map((spread) => {
    const geometry = toCell(new PlaneGeometry(tuft.width, tuft.height), 'weeds', tuft.variant);
    geometry.translate(0, tuft.height / 2, 0);
    const mesh = new Mesh(geometry, m.weeds);
    mesh.position.set(tuft.x, tuft.y, tuft.z);
    mesh.rotation.y = -tuft.turn + spread;
    mesh.name = 'weeds';
    return mesh;
  });
}

/** Meshes for everything scattered. They never move, so the zone merges them (SPEC §6.13). */
export function decalMeshes(m: DecalMaterials, scattered: Scattered): Mesh[] {
  return [
    ...scattered.flats.map((decal) => flatMesh(m, decal)),
    ...scattered.walls.map((decal) => wallMesh(m, decal)),
    ...scattered.weeds.flatMap((tuft) => weedMeshes(m, tuft)),
  ];
}
