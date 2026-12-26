/**
 * A copy of a `.gltf` with one of its animations and none of the others, nor their data. The
 * person's files (step 7.5) come with 24 animations each and the app uses one, so this makes
 * what the site sends about a third of the size. The owner's own files are never changed.
 */
interface Gltf {
  animations?: { name?: string; samplers: { input: number; output: number }[] }[];
  meshes?: { primitives: { attributes: Record<string, number>; indices?: number; targets?: Record<string, number>[] }[] }[];
  skins?: { inverseBindMatrices?: number }[];
  accessors: { bufferView?: number; sparse?: unknown }[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number }[];
  buffers: { uri?: string; byteLength: number }[];
  images?: { bufferView?: number }[];
}

const EMBEDDED = /^data:[^,]*;base64,/;

export function keepAnimation(text: string, name: string): string {
  const gltf = JSON.parse(text) as Gltf;
  const [buffer] = gltf.buffers;
  // Only the plain kind of file this pack has. Anything else goes out as it is.
  const isPlain =
    gltf.buffers.length === 1 && buffer?.uri !== undefined && EMBEDDED.test(buffer.uri) && !gltf.images?.length && !gltf.accessors.some(({ sparse }) => sparse);
  if (!isPlain || !buffer?.uri) return text;

  gltf.animations = (gltf.animations ?? []).filter((animation) => animation.name === name);
  const accessors = new Map<number, number>();
  const kept: Gltf['accessors'] = [];
  const keep = (old: number): number => {
    let index = accessors.get(old);
    const accessor = gltf.accessors[old];
    if (index === undefined && accessor) {
      index = kept.push({ ...accessor }) - 1;
      accessors.set(old, index);
    }
    return index ?? old;
  };
  const keepAll = (attributes: Record<string, number>): void => {
    for (const [key, value] of Object.entries(attributes)) attributes[key] = keep(value);
  };
  for (const { samplers } of gltf.animations) {
    for (const sampler of samplers) Object.assign(sampler, { input: keep(sampler.input), output: keep(sampler.output) });
  }
  for (const { primitives } of gltf.meshes ?? []) {
    for (const primitive of primitives) {
      keepAll(primitive.attributes);
      primitive.targets?.forEach(keepAll);
      if (primitive.indices !== undefined) primitive.indices = keep(primitive.indices);
    }
  }
  for (const skin of gltf.skins ?? []) {
    if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = keep(skin.inverseBindMatrices);
  }

  const bytes = Buffer.from(buffer.uri.replace(EMBEDDED, ''), 'base64');
  const views = new Map<number, number>();
  const keptViews: Gltf['bufferViews'] = [];
  const pieces: Buffer[] = [];
  let length = 0;
  for (const accessor of kept) {
    const old = accessor.bufferView;
    const view = old === undefined ? undefined : gltf.bufferViews[old];
    if (old === undefined || !view) continue;
    let index = views.get(old);
    if (index === undefined) {
      const start = view.byteOffset ?? 0;
      index = keptViews.push({ ...view, byteOffset: length }) - 1;
      views.set(old, index);
      // Every piece starts on a multiple of four, as the format asks.
      const padded = Math.ceil(view.byteLength / 4) * 4;
      pieces.push(bytes.subarray(start, start + view.byteLength), Buffer.alloc(padded - view.byteLength));
      length += padded;
    }
    accessor.bufferView = index;
  }
  gltf.accessors = kept;
  gltf.bufferViews = keptViews;
  gltf.buffers = [{ uri: `data:application/octet-stream;base64,${Buffer.concat(pieces).toString('base64')}`, byteLength: length }];
  return JSON.stringify(gltf);
}
