/**
 * Shot thumbnails kept in the browser (step 5.1). They're only a cache: each is stored with
 * the key of everything it was drawn from, and one whose key no longer matches is drawn
 * again. They're pictures, too big for localStorage, so they go in IndexedDB. If the browser
 * won't open it, they're kept for this visit only and drawn again next time.
 */

export interface StoredThumbnail {
  /** What the picture was drawn from (see `thumbnailKey`). */
  key: string;
  png: Blob;
}

// Not plain `liminal-town`: the save-folder bridge of earlier versions (D16, replaced by D18)
// used that name with a store of its own, and browsers that ran it still have it. Opening it
// at the same version finds no thumbnail store, so every thumbnail failed there.
const DATABASE = 'liminal-town-thumbnails';
const STORE = 'thumbnails';

let opening: Promise<IDBDatabase | undefined> | undefined;
const forThisVisit = new Map<string, StoredThumbnail>();

function request<T>(asked: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    asked.onsuccess = () => resolve(asked.result);
    asked.onerror = () => reject(asked.error ?? new Error('The browser refused to store a thumbnail.'));
  });
}

function database(): Promise<IDBDatabase | undefined> {
  opening ??= new Promise((resolve) => {
    try {
      const asked = indexedDB.open(DATABASE, 1);
      asked.onupgradeneeded = () => asked.result.createObjectStore(STORE);
      asked.onsuccess = () => resolve(asked.result);
      asked.onerror = () => resolve(undefined);
      asked.onblocked = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
  return opening;
}

/** The thumbnail store, or undefined if the browser won't give it: then this visit's map is used. */
async function store(mode: IDBTransactionMode): Promise<IDBObjectStore | undefined> {
  const db = await database();
  try {
    return db?.transaction(STORE, mode).objectStore(STORE);
  } catch {
    // A missing store, or a database closed under us: drawing must carry on regardless.
    return undefined;
  }
}

function isStored(value: unknown): value is StoredThumbnail {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as StoredThumbnail).key === 'string' &&
    (value as StoredThumbnail).png instanceof Blob
  );
}

/** The thumbnail kept for shot `id`, whatever it was drawn from. */
export async function getThumbnail(id: string): Promise<StoredThumbnail | undefined> {
  const kept = await store('readonly');
  if (!kept) return forThisVisit.get(id);
  const value: unknown = await request(kept.get(id)).catch(() => undefined);
  return isStored(value) ? value : forThisVisit.get(id);
}

export async function putThumbnail(id: string, thumbnail: StoredThumbnail): Promise<void> {
  forThisVisit.set(id, thumbnail);
  const kept = await store('readwrite');
  // Kept for this visit either way, so a full or refused store only means drawing it again.
  if (kept) await request(kept.put(thumbnail, id)).catch(() => undefined);
}

/** Forgets the thumbnails of shots that no longer exist. */
export async function keepThumbnailsOf(ids: readonly string[]): Promise<void> {
  const wanted = new Set(ids);
  for (const id of forThisVisit.keys()) if (!wanted.has(id)) forThisVisit.delete(id);
  const kept = await store('readonly');
  if (!kept) return;
  const stored = await request(kept.getAllKeys()).catch(() => []);
  const stale = stored.filter((id) => typeof id === 'string' && !wanted.has(id));
  if (stale.length === 0) return;
  // A new transaction: the first one closed while waiting for its answer.
  const removing = await store('readwrite');
  if (!removing) return;
  await Promise.all(stale.map((id) => request(removing.delete(id)).catch(() => undefined)));
}
