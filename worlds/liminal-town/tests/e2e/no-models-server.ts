/** A second app server that finds no model packs: its models folder is always empty. */
export const NO_MODELS_PORT = 5197;
export const NO_MODELS_URL = `http://localhost:${NO_MODELS_PORT}`;
/** Inside the project, so the server may serve it, and ignored by git with node_modules. */
export const NO_MODELS_DIR = 'node_modules/.liminal-no-models';

/** The warning the app gives, once per pack, when a pack isn't downloaded. */
export function isMissingPackWarning(text: string): boolean {
  return /isn't in assets\/models\/.+ so (\d+ models use|the person uses) (the )?procedural stand-ins?/.test(text);
}
