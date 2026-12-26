/**
 * Tells the app where each model in the manifest is (SPEC §6.14), through the module
 * `virtual:liminal-models`. The browser can't list folders, so the build looks for it. A
 * built app gets copies of only the files the manifest uses, at the same paths.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';
import { addressOf, findUsedModels } from './model-files.ts';
import { PERSON_FILES, RESTING } from '../src/world/assets/people-files.ts';
import { keepAnimation } from './keep-animation.ts';

const MODULE = 'virtual:liminal-models';
const RESOLVED = `\0${MODULE}`;

/**
 * `folder` is relative to the project. The tests point it at an empty folder to check the
 * app as if no packs were downloaded, without touching the owner's own.
 */
export function modelsPlugin(folder = process.env.LIMINAL_MODELS_DIR ?? 'assets/models'): Plugin {
  let root = process.cwd();
  const modelsFolder = () => path.resolve(root, folder);
  const pagePath = () => path.relative(root, modelsFolder()).split(path.sep).join('/');

  return {
    name: 'liminal-models',
    configResolved(config) {
      root = config.root;
    },
    resolveId: (id) => (id === MODULE ? RESOLVED : undefined),
    load(id) {
      if (id !== RESOLVED) return undefined;
      const files = Object.fromEntries(
        findUsedModels(modelsFolder()).map(({ entry, file }) => [
          entry.id,
          file === null ? null : addressOf(pagePath(), file),
        ]),
      );
      return `export const MODEL_FILES = ${JSON.stringify(files, null, 2)};\n`;
    },
    generateBundle() {
      for (const { entry, files } of findUsedModels(modelsFolder())) {
        const isPerson = PERSON_FILES.some(({ id }) => id === entry.id);
        for (const file of files) {
          this.emitFile({
            type: 'asset',
            fileName: `${pagePath()}/${file}`,
            source:
              isPerson && file.endsWith('.gltf')
                ? keepAnimation(readFileSync(path.join(modelsFolder(), file), 'utf8'), RESTING)
                : readFileSync(path.join(modelsFolder(), file)),
          });
        }
      }
    },
    configureServer(server: ViteDevServer) {
      // A pack unzipped while the app is open shows after one automatic reload.
      server.watcher.add(modelsFolder());
      const changed = (file: string) => {
        if (!path.resolve(file).startsWith(modelsFolder())) return;
        const module = server.moduleGraph.getModuleById(RESOLVED);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', changed);
      server.watcher.on('unlink', changed);
    },
  };
}
