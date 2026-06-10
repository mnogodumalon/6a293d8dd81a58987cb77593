import type { EnrichedBeitragsplanung } from '@/types/enriched';
import type { Beitragsplanung, Kanaele } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface BeitragsplanungMaps {
  kanaeleMap: Map<string, Kanaele>;
}

export function enrichBeitragsplanung(
  beitragsplanung: Beitragsplanung[],
  maps: BeitragsplanungMaps
): EnrichedBeitragsplanung[] {
  return beitragsplanung.map(r => ({
    ...r,
    kanaeleName: resolveDisplay(r.fields.kanaele, maps.kanaeleMap, 'kanalname'),
  }));
}
