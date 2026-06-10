import type { Beitragsplanung } from './app';

export type EnrichedBeitragsplanung = Beitragsplanung & {
  kanaeleName: string;
};
