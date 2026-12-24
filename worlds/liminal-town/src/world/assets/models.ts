import { Group, Mesh, type Object3D, type ShaderMaterial } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { FALLBACKS, type PropMaterials } from '../props';
import type { ModelTemplate } from './convert';
import type { ModelTemplates } from './loader';
import { MODELS, type ModelEntry } from './manifest';

/**
 * What the areas place models with. Every copy of a model shares its materials, so the town's
 * batching merges them all into a few draw calls (SPEC §6.13).
 */
export interface Models {
  /** A copy of the imported model, or its procedural stand-in if the model isn't there. */
  place: (id: string) => Object3D;
  /** A copy of the imported model, or null if it isn't there. */
  imported: (id: string) => Object3D | null;
  /** The procedural stand-in, whether or not the model is there. */
  fallback: (id: string) => Object3D;
  /** Whether the imported model is there. */
  has: (id: string) => boolean;
}

function entryFor(id: string): ModelEntry {
  const entry = MODELS.find((model) => model.id === id);
  if (!entry) throw new Error(`The manifest has no model called "${id}".`);
  return entry;
}

/** Materials for a model's parts, made once, outdoors or in a room as the manifest says. */
function materialsFor(template: ModelTemplate, entry: ModelEntry): ShaderMaterial[] {
  const outdoor = entry.placement === 'outdoor';
  return template.parts.map((part) =>
    psxMaterial({
      ...(part.map ? { map: part.map } : {}),
      color: part.color,
      vertexColors: part.vertexColors,
      wet: outdoor,
      interior: !outdoor,
    }),
  );
}

export function createModels(templates: ModelTemplates, props: PropMaterials): Models {
  const materials = new Map<string, ShaderMaterial[]>();

  const imported = (id: string): Object3D | null => {
    const entry = entryFor(id);
    const template = templates.get(id);
    if (!template) return null;
    let made = materials.get(id);
    if (!made) materials.set(id, (made = materialsFor(template, entry)));
    const model = new Group();
    model.name = id;
    template.parts.forEach((part, i) => {
      const material = made[i];
      if (material) model.add(new Mesh(part.geometry, material));
    });
    return model;
  };

  const fallback = (id: string): Object3D => {
    const model = FALLBACKS[entryFor(id).fallback](props);
    model.name = `${id} (procedural)`;
    return model;
  };

  return {
    imported,
    fallback,
    place: (id) => imported(id) ?? fallback(id),
    has: (id) => Boolean(templates.get(entryFor(id).id)),
  };
}
