import type { Object3D } from 'three';
import { MODEL_FILES } from 'virtual:liminal-models';
import { convertModel, type ModelTemplate, type TextureCache } from './convert';
import { gradeFor } from './grade';
import { MODELS, PACKS, type ModelEntry, type PackId } from './manifest';

/**
 * Loads every model in the manifest that's on disk (SPEC §6.14). Nothing here can stop the
 * app: a missing or broken file only means its procedural stand-in is used.
 */

/** Each manifest id's converted model, or null if it couldn't be had. */
export type ModelTemplates = ReadonlyMap<string, ModelTemplate | null>;

/**
 * Wait for this before building the town, like the textures, so the picture never changes
 * partway through. `files` is the build's list of what's on disk.
 */
export async function loadModels(
  files: Readonly<Record<string, string | null>> = MODEL_FILES,
): Promise<ModelTemplates> {
  const textures: TextureCache = new Map();
  const missing = new Map<PackId, ModelEntry[]>();
  const results = await Promise.all(
    MODELS.map(async (entry): Promise<[string, ModelTemplate | null]> => {
      const url = files[entry.id];
      if (!url) {
        missing.set(entry.pack, [...(missing.get(entry.pack) ?? []), entry]);
        return [entry.id, null];
      }
      try {
        const grade = gradeFor(PACKS[entry.pack].grade, entry.grade);
        return [entry.id, convertModel(await loadFile(url), entry, grade, textures)];
      } catch (error) {
        console.warn(
          `Couldn't use ${decodeURIComponent(url)} (${String(error)}), so "${entry.id}" uses its procedural stand-in.`,
        );
        return [entry.id, null];
      }
    }),
  );
  warnAboutMissing(missing);
  return new Map(results);
}

/** One warning per pack that isn't there at all, and one per file a present pack lacks. */
function warnAboutMissing(missing: ReadonlyMap<PackId, ModelEntry[]>): void {
  for (const [packId, entries] of missing) {
    const pack = PACKS[packId];
    const total = MODELS.filter((entry) => entry.pack === packId).length;
    if (entries.length === total) {
      console.warn(
        `${pack.name} isn't in assets/models/${pack.folder}/ (download it from ${pack.url}), so ${total} models use procedural stand-ins.`,
      );
      continue;
    }
    for (const entry of entries) {
      console.warn(
        `${pack.name} has no file called "${entry.file}", so "${entry.id}" uses its procedural stand-in.`,
      );
    }
  }
}

async function loadFile(url: string): Promise<Object3D> {
  const extension = url.slice(url.lastIndexOf('.') + 1).toLowerCase();
  // Each loader is fetched only when a model needs it, which keeps the app quick to open.
  if (extension === 'glb' || extension === 'gltf') {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    return (await new GLTFLoader().loadAsync(url)).scene;
  }
  if (extension === 'obj') return loadObj(url);
  if (extension === 'fbx') {
    const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
    return new FBXLoader().loadAsync(url);
  }
  throw new Error(`no loader for .${extension} files`);
}

/** An OBJ names its material list on a `mtllib` line. The list is optional. */
async function loadObj(url: string): Promise<Object3D> {
  const [{ OBJLoader }, { MTLLoader }] = await Promise.all([
    import('three/addons/loaders/OBJLoader.js'),
    import('three/addons/loaders/MTLLoader.js'),
  ]);
  const text = await (await fetch(url)).text();
  const loader = new OBJLoader();
  const library = /^\s*mtllib\s+(.+?)\s*$/m.exec(text)?.[1];
  if (library) {
    const folder = url.slice(0, url.lastIndexOf('/') + 1);
    const materials = await new MTLLoader().setPath(folder).loadAsync(encodeURIComponent(library));
    materials.preload();
    loader.setMaterials(materials);
  }
  return loader.parse(text);
}
