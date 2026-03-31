import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Beispieleingabe } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [beispieleingabe, setBeispieleingabe] = useState<Beispieleingabe[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [beispieleingabeData] = await Promise.all([
        LivingAppsService.getBeispieleingabe(),
      ]);
      setBeispieleingabe(beispieleingabeData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [beispieleingabeData] = await Promise.all([
          LivingAppsService.getBeispieleingabe(),
        ]);
        setBeispieleingabe(beispieleingabeData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  return { beispieleingabe, setBeispieleingabe, loading, error, fetchAll };
}