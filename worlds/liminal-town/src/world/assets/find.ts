import type { ModelEntry, Pack } from './manifest';

/**
 * Finding a model's file among the packs the owner unzipped (SPEC §6.14), and the files it
 * needs beside it. Paths are relative to `assets/models/`, with forward slashes. No file
 * access here: the build plugin reads the disk and hands the results in.
 */

/** Tried in this order: glTF keeps its materials best, FBX worst. */
export const MODEL_EXTENSIONS = ['glb', 'gltf', 'obj', 'fbx'] as const;

/** Letters and digits only, so "Car Kit", "car-kit" and "car_kit" all match. */
function simplify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Whether a file is inside a pack's folder. The pack's own folder name is enough, with or
 * without the maker's name in front, which is how Kenney's zips unpack (`kenney_car-kit`).
 */
export function isInPack(file: string, pack: Pack): boolean {
  const [maker, folder] = file.split('/');
  const [packMaker = '', packName = ''] = pack.folder.split('/');
  if (maker === undefined || folder === undefined || simplify(maker) !== simplify(packMaker)) {
    return false;
  }
  const name = simplify(folder);
  const wanted = simplify(packName);
  return name === wanted || name === simplify(packMaker) + wanted;
}

function baseName(file: string): string {
  return file.slice(file.lastIndexOf('/') + 1);
}

/**
 * The model's file, or null if its pack or the file isn't there. When a pack holds two files
 * of the same name, the one nearest the pack's top folder wins, then the first by name, so
 * the choice never changes between runs.
 */
export function findModelFile(
  files: readonly string[],
  entry: Pick<ModelEntry, 'file'>,
  pack: Pack,
): string | null {
  const inPack = files.filter((file) => isInPack(file, pack));
  for (const extension of MODEL_EXTENSIONS) {
    const wanted = `${entry.file}.${extension}`.toLowerCase();
    const matches = inPack
      .filter((file) => baseName(file).toLowerCase() === wanted)
      .sort((a, b) => a.split('/').length - b.split('/').length || (a < b ? -1 : a > b ? 1 : 0));
    if (matches[0] !== undefined) return matches[0];
  }
  return null;
}

/** `dir/../x` becomes `x`. Null if the path climbs out of `assets/models/`. */
export function joinPath(folder: string, relative: string): string | null {
  const parts: string[] = [];
  for (const part of `${folder}/${relative}`.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (parts.pop() === undefined) return null;
    } else {
      parts.push(part);
    }
  }
  return parts.join('/');
}

function folderOf(file: string): string {
  const slash = file.lastIndexOf('/');
  return slash < 0 ? '' : file.slice(0, slash);
}

/** The JSON part of a glTF file: all of a `.gltf`, or the first chunk of a `.glb`. */
function gltfJson(file: string, bytes: Uint8Array): unknown {
  if (file.toLowerCase().endsWith('.gltf')) return JSON.parse(new TextDecoder().decode(bytes));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // A 12-byte header, then the JSON chunk's length and type, then the JSON itself.
  const length = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
}

function urisIn(json: unknown): string[] {
  if (typeof json !== 'object' || json === null) return [];
  const lists = [(json as { images?: unknown }).images, (json as { buffers?: unknown }).buffers];
  return lists.flatMap((list) =>
    Array.isArray(list)
      ? list.flatMap((item: unknown) => {
          const uri = (item as { uri?: unknown } | null)?.uri;
          return typeof uri === 'string' && !uri.startsWith('data:') ? [decodeURIComponent(uri)] : [];
        })
      : [],
  );
}

/** Lines such as `mtllib sedan.mtl` or `map_Kd Textures/colormap.png`: the file named last. */
function namedFiles(text: string, keywords: RegExp): string[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const words = line.trim().split(/\s+/);
    const [keyword] = words;
    const name = words.at(-1);
    return keyword && name && words.length > 1 && keywords.test(keyword) ? [name] : [];
  });
}

/**
 * The other files a model file loads: a glTF's textures and data, an OBJ's material list, or
 * a material list's textures. FBX files keep their textures inside. Paths come back relative
 * to `assets/models/`. Anything that would climb out of it is left out.
 */
export function referencedFiles(file: string, bytes: Uint8Array): string[] {
  const lower = file.toLowerCase();
  let names: string[] = [];
  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) names = urisIn(gltfJson(file, bytes));
  else if (lower.endsWith('.obj')) names = namedFiles(new TextDecoder().decode(bytes), /^mtllib$/);
  else if (lower.endsWith('.mtl')) {
    names = namedFiles(new TextDecoder().decode(bytes), /^(map_K[ad]|map_d|map_bump|bump)$/i);
  }
  const folder = folderOf(file);
  return names.flatMap((name) => {
    const joined = joinPath(folder, name.replace(/\\/g, '/'));
    return joined === null ? [] : [joined];
  });
}
