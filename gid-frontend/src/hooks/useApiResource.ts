import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiErrorMessage } from '@/lib/api';

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return error.message;
    if (error.status === 403) return 'Vous n’avez pas les droits nécessaires pour consulter ces données.';
    if (error.status === 404) return 'Les données demandées sont introuvables.';
    return apiErrorMessage(error) || 'Le chargement des données a échoué.';
  }
  return 'Une erreur inattendue a empêché le chargement des données.';
}

export function useApiResource<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(undefined);
    load()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [attempt, load]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const result = await load();
      setData(result);
      return result;
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    } finally {
      setLoading(false);
    }
  }, [load]);

  return { data, loading, error, retry, reload };
}
