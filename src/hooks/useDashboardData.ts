import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Beitragsplanung, Kanaele } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [beitragsplanung, setBeitragsplanung] = useState<Beitragsplanung[]>([]);
  const [kanaele, setKanaele] = useState<Kanaele[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [beitragsplanungData, kanaeleData] = await Promise.all([
        LivingAppsService.getBeitragsplanung(),
        LivingAppsService.getKanaele(),
      ]);
      setBeitragsplanung(beitragsplanungData);
      setKanaele(kanaeleData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [beitragsplanungData, kanaeleData] = await Promise.all([
          LivingAppsService.getBeitragsplanung(),
          LivingAppsService.getKanaele(),
        ]);
        setBeitragsplanung(beitragsplanungData);
        setKanaele(kanaeleData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const kanaeleMap = useMemo(() => {
    const m = new Map<string, Kanaele>();
    kanaele.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kanaele]);

  return { beitragsplanung, setBeitragsplanung, kanaele, setKanaele, loading, error, fetchAll, kanaeleMap };
}