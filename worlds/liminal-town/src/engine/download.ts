import { safeName } from './names';

export type DownloadExtension = '.png' | '.json' | '.zip';

/**
 * Hands a file to the browser as a download, so it lands in Downloads like any other
 * (SPEC §6.12). Works the same in Safari, Chrome and Edge, on the site and on localhost.
 * Returns the file name. If that name is taken, the browser adds a number itself.
 */
export function download(data: Blob, name: string, extension: DownloadExtension): string {
  const fileName = `${safeName(name)}${extension}`;
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser has started reading the file by now. A minute is generous for a big one.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return fileName;
}
