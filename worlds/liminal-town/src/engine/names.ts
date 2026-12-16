/**
 * Names the app gives files and presets (SPEC §6.12). Kept strict so a name can never turn
 * into a path, look like another file, or confuse Finder or DaVinci Resolve.
 */

const NAME_PATTERN = /^[a-z0-9_-]+$/;

// File systems stop at 255 bytes. This leaves room for an extension and a browser's " (2)".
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
