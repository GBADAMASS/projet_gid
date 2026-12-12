import { useCallback, useEffect, useState, type DependencyList } from 'react';

/** Chargement / erreur / données d'un appel de service, avec relance. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ loading: true });
    fn().then(
      (data) => { if (alive) setState({ data, loading: false }); },
      (e: unknown) => { if (alive) setState({ error: e instanceof Error ? e.message : 'Erreur inattendue', loading: false }); },
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);
  return { ...state, reload };
}
