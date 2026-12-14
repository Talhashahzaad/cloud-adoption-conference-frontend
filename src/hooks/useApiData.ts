import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '../services/http';

type State<T> = { data: T | null; loading: boolean; refreshing: boolean; error: string };

/**
 * Loads data for a screen with consistent loading / refreshing / error state.
 *
 * Only the most recent request may update state, so a slow earlier response can never
 * overwrite newer data, and nothing is set after the screen unmounts.
 */
export function useApiData<T>(loader: (() => Promise<T>) | null, deps: readonly unknown[]) {
  const [state, setState] = useState<State<T>>({ data: null, loading: loader !== null, refreshing: false, error: '' });
  const requestRef = useRef(0);
  const mountedRef = useRef(true);
  const loaderRef = useRef(loader);

  // Declared before the loading effect so the newest loader is in place when that effect runs.
  useEffect(() => {
    loaderRef.current = loader;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current += 1;
    };
  }, []);

  const run = useCallback(async (mode: 'reset' | 'initial' | 'refresh') => {
    const current = loaderRef.current;
    const id = ++requestRef.current;
    if (!current) {
      setState({ data: null, loading: false, refreshing: false, error: '' });
      return;
    }
    setState((previous) => {
      // 'reset': the query itself changed, so data from the previous query must not stay on screen.
      const data = mode === 'reset' ? null : previous.data;
      return { data, loading: mode !== 'refresh' && data === null, refreshing: mode === 'refresh', error: '' };
    });
    try {
      const data = await current();
      if (!mountedRef.current || id !== requestRef.current) return;
      setState({ data, loading: false, refreshing: false, error: '' });
    } catch (error) {
      if (!mountedRef.current || id !== requestRef.current) return;
      setState((previous) => ({ ...previous, loading: false, refreshing: false, error: errorMessage(error) }));
    }
  }, []);

  useEffect(() => {
    void run('reset');
    // The caller's dependency list decides when to reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  const reload = useCallback(() => run('initial'), [run]);
  const refresh = useCallback(() => run('refresh'), [run]);
  const setData = useCallback((updater: (current: T | null) => T | null) => {
    setState((previous) => ({ ...previous, data: updater(previous.data) }));
  }, []);

  return { ...state, reload, refresh, setData };
}
