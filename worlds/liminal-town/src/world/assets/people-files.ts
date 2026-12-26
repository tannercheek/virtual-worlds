import type { PackId } from './manifest';

/**
 * The person's models (step 7.5). Beside the manifest's list rather than in it: these have a
 * skeleton, are posed before they're converted, and share one stand-in (`props/figure.ts`).
 * Plain data, because the build reads it too.
 */
export interface PersonFile {
  id: string;
  pack: PackId;
  file: string;
  fallback: 'figure';
}

export const PERSON_FILES = [
  { id: 'person-hoodie', pack: 'quaternius-modular-men', file: 'Casual_Hoodie', fallback: 'figure' },
  // The hoodie comes with shorts, so he borrows this one's trousers and shoes.
  { id: 'person-trousers', pack: 'quaternius-modular-men', file: 'Casual_2', fallback: 'figure' },
  { id: 'person-suit', pack: 'quaternius-modular-men', file: 'Suit', fallback: 'figure' },
] as const satisfies readonly PersonFile[];

export type PersonFileId = (typeof PERSON_FILES)[number]['id'];

/** The animation every pose starts from. The site's copies of the files keep only this one. */
export const RESTING = 'Idle_Neutral';
