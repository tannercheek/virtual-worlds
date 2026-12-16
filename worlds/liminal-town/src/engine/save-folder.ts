/**
 * The folder the owner picked for saving (SPEC §6.12). It uses the browser's File System
 * Access API, which Chrome and Edge have. The app never writes outside this folder, and
 * inside it only into subfolders (`stills/`, `presets/`, loop folders), never loose files.
 */

declare global {
  interface Window {
    // Chrome and Edge only, so TypeScript's standard list of browser features leaves it out.
    showDirectoryPicker?(options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
    }): Promise<FileSystemDirectoryHandle>;
  }
}

/** Also Chrome and Edge only. Optional, so a browser without them still type-checks. */
interface PermissionMethods {
  queryPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
}

export type FolderState =
  | { kind: 'unsupported' }
  | { kind: 'none' }
  | { kind: 'needs-permission'; name: string }
  | { kind: 'ready'; name: string };

// ---------------------------------------------------------------- names

const NAME_PATTERN = /^[a-z0-9_-]+$/;

// File systems stop at 255 bytes. This leaves room for an extension and a "-99".
export const MAX_NAME_LENGTH = 200;

export function isSafeName(name: unknown): name is string {
  return typeof name === 'string' && name.length <= MAX_NAME_LENGTH && NAME_PATTERN.test(name);
}

export function safeName(name: unknown): string {
  if (!isSafeName(name)) {
    throw new Error(
      `Names can only use a-z, 0-9, "-" and "_" (up to ${MAX_NAME_LENGTH} characters).`,
    );
  }
  return name;
}

export type FileExtension = '.png' | '.json' | '.txt';

/** A file inside the save folder: at least one subfolder, then a name and an extension. */
export interface FilePath {
  folders: readonly string[];
  name: string;
  extension: FileExtension;
}

const EXTENSIONS: readonly string[] = ['.png', '.json', '.txt'] satisfies FileExtension[];

/** Every part is checked here, so no other code can reach outside the folder. */
function checkPath({ folders, name, extension }: FilePath): void {
  if (folders.length === 0) throw new Error('Files are only saved inside a subfolder.');
  folders.forEach(safeName);
  safeName(name);
  if (!EXTENSIONS.includes(extension)) throw new Error(`Can't save a "${extension}" file.`);
}

export function describePath({ folders, name, extension }: FilePath): string {
  return `${[...folders, name].join('/')}${extension}`;
}

// ---------------------------------------------------------------- the chosen folder

let folder: FileSystemDirectoryHandle | undefined;
let permitted = false;
const listeners = new Set<(state: FolderState) => void>();

function isSupported(): boolean {
  return typeof window.showDirectoryPicker === 'function';
}

export function folderState(): FolderState {
  if (folder) return { kind: permitted ? 'ready' : 'needs-permission', name: folder.name };
  return { kind: isSupported() ? 'none' : 'unsupported' };
}

/** Calls `listener` whenever the folder or its permission changes. Returns a way to stop. */
export function onFolderChange(listener: (state: FolderState) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function announce(): void {
  const state = folderState();
  listeners.forEach((listener) => listener(state));
}

/** The folder, if it can be written to right now. */
export function readyFolder(): FileSystemDirectoryHandle | undefined {
  return permitted ? folder : undefined;
}

async function permission(
  handle: FileSystemDirectoryHandle,
  ask: boolean,
): Promise<PermissionState> {
  const methods = handle as FileSystemDirectoryHandle & PermissionMethods;
  const check = ask ? methods.requestPermission : methods.queryPermission;
  // A folder without these, such as the browser's private test folder, is always writable.
  return check ? check.call(handle, { mode: 'readwrite' }) : 'granted';
}

/** Picks up the folder from the last visit. The browser may want the owner's OK again. */
export async function restoreFolder(): Promise<FolderState> {
  const saved = await loadHandle();
  if (saved) {
    folder = saved;
    permitted = (await permission(saved, false)) === 'granted';
    announce();
  }
  return folderState();
}

/** Opens the browser's folder picker. Returns undefined if the owner cancels. */
export async function pickFolder(): Promise<FileSystemDirectoryHandle | undefined> {
  if (!window.showDirectoryPicker) throw new Error('Saving files needs Chrome or Edge.');
  try {
    // The id makes the picker open where the owner chose last time.
    return await window.showDirectoryPicker({ id: 'liminal-town', mode: 'readwrite' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return undefined;
    throw error;
  }
}

/** Makes `handle` the save folder and remembers it for the next visit. */
export async function setFolder(handle: FileSystemDirectoryHandle): Promise<void> {
  if ((await permission(handle, true)) !== 'granted') {
    throw new Error(`Liminal Town wasn't allowed to save in "${handle.name}".`);
  }
  await storeHandle(handle);
  folder = handle;
  permitted = true;
  announce();
}

/** Asks the browser again. Needs a click, because browsers only ask in answer to one. */
export async function requestAccess(): Promise<boolean> {
  if (!folder) return false;
  permitted = (await permission(folder, true)) === 'granted';
  announce();
  return permitted;
}

// ---------------------------------------------------------------- reading and writing

function isNotFound(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError';
}

async function subfolder(
  root: FileSystemDirectoryHandle,
  folders: readonly string[],
  create: boolean,
): Promise<FileSystemDirectoryHandle> {
  let current = root;
  for (const name of folders) current = await current.getDirectoryHandle(name, { create });
  return current;
}

function fileName(path: FilePath): string {
  return `${path.name}${path.extension}`;
}

/** Returns the file's text, or undefined if there's no such file. */
export async function readText(
  root: FileSystemDirectoryHandle,
  path: FilePath,
): Promise<string | undefined> {
  checkPath(path);
  try {
    const parent = await subfolder(root, path.folders, false);
    const file = await (await parent.getFileHandle(fileName(path))).getFile();
    return await file.text();
  } catch (error) {
    if (isNotFound(error)) return undefined;
    throw error;
  }
}

/**
 * Writes a file, replacing any old one. The browser writes to a temporary file and swaps it
 * in at the end, so a failure halfway can't damage the saved one.
 */
export async function writeFile(
  root: FileSystemDirectoryHandle,
  path: FilePath,
  data: Blob | string,
): Promise<void> {
  checkPath(path);
  const parent = await subfolder(root, path.folders, true);
  const handle = await parent.getFileHandle(fileName(path), { create: true });
  const stream = await handle.createWritable();
  try {
    await stream.write(data);
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => undefined);
    throw error;
  }
}

/** Creates a file, or returns false (leaving it untouched) if that file already exists. */
export async function writeNewFile(
  root: FileSystemDirectoryHandle,
  path: FilePath,
  data: Blob | string,
): Promise<boolean> {
  checkPath(path);
  const parent = await subfolder(root, path.folders, true);
  try {
    await parent.getFileHandle(fileName(path));
    return false;
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  try {
    await writeFile(root, path, data);
  } catch (error) {
    // For example, the disk is full. This call created the file, so it's safe to remove.
    await removeFile(root, path).catch(() => undefined);
    throw error;
  }
  return true;
}

/** Returns false if there was no such file. */
export async function removeFile(root: FileSystemDirectoryHandle, path: FilePath): Promise<boolean> {
  checkPath(path);
  try {
    const parent = await subfolder(root, path.folders, false);
    await parent.removeEntry(fileName(path));
    return true;
  } catch (error) {
    if (isNotFound(error)) return false;
    throw error;
  }
}

/** The names (without extension) of the files in a subfolder that end in `extension`. */
export async function listNames(
  root: FileSystemDirectoryHandle,
  folders: readonly string[],
  extension: FileExtension,
): Promise<string[]> {
  folders.forEach(safeName);
  let parent: FileSystemDirectoryHandle;
  try {
    parent = await subfolder(root, folders, false);
  } catch (error) {
    if (isNotFound(error)) return [];
    throw error;
  }
  const names: string[] = [];
  for await (const [entry, handle] of parent) {
    if (handle.kind === 'file' && entry.endsWith(extension)) names.push(entry.slice(0, -extension.length));
  }
  return names.filter(isSafeName).sort();
}

// ---------------------------------------------------------------- remembering the folder

// Folder handles can't go in localStorage, but IndexedDB can hold them.
const DATABASE = 'liminal-town';
const STORE = 'save-folder';
const KEY = 'folder';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("The browser's storage didn't open."));
  });
}

async function useStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(database.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error ?? new Error("The browser's storage failed."));
    });
  } finally {
    database.close();
  }
}

async function loadHandle(): Promise<FileSystemDirectoryHandle | undefined> {
  const saved = await useStore<unknown>('readonly', (store) => store.get(KEY));
  return saved instanceof FileSystemDirectoryHandle ? saved : undefined;
}

async function storeHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  await useStore('readwrite', (store) => store.put(handle, KEY));
}
