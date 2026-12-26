import type { Group } from 'three';
import type { FallbackName } from '../assets/manifest';
import { bed, chair, crtTv, desk, nightstand, tableLamp } from './furniture';
import { lightStrand, smallTree } from './holiday';
import type { PropMaterials } from './materials';
import { bush, pine, rock } from './nature';
import { pickup, sedan, suv, van } from './vehicles';

export { createPropMaterials, CAR_PAINTS, type PropMaterials } from './materials';
export { PROPS, PROP_IDS, propSpec, type PropId } from './catalog';
export { createProps, type PropPlacement, type Props } from './place';
export type { PropFamily, PropSize, PropSpec } from './prop';

/** Every procedural stand-in a manifest entry can name (SPEC §6.14). */
export const FALLBACKS: Readonly<Record<FallbackName, (m: PropMaterials) => Group>> = {
  sedan: (m) => sedan(m),
  suv: (m) => suv(m),
  van: (m) => van(m),
  pickup: (m) => pickup(m),
  bed,
  desk,
  chair,
  crtTv: (m) => crtTv(m),
  tableLamp: (m) => tableLamp(m),
  nightstand,
  rock,
  bush,
  pine,
  smallTree,
  lightStrand,
};
