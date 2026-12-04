import { useCallback, useRef, useState } from 'react';
import { clone } from './utils';

/** حالة مع تراجع/إعادة. التغييرات الورا بعض بسرعة (زي الكتابة) بتتجمع في خطوة واحدة. */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState(initial);
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const lastAt = useRef(0);
  const [, force] = useState(0);

  const change = useCallback((fn: (draft: T) => void) => {
    setState((cur) => {
      const next = clone(cur); fn(next);
      const now = Date.now();
      if (now - lastAt.current > 700) { past.current.push(cur); if (past.current.length > 100) past.current.shift(); }
      lastAt.current = now; future.current = [];
      return next;
    });
    force((n) => n + 1);
  }, []);
  const undo = useCallback(() => setState((cur) => { const p = past.current.pop(); if (!p) return cur; future.current.push(cur); lastAt.current = 0; return p; }), []);
  const redo = useCallback(() => setState((cur) => { const f = future.current.pop(); if (!f) return cur; past.current.push(cur); lastAt.current = 0; return f; }), []);
  const reset = useCallback((v: T) => { past.current = []; future.current = []; setState(v); }, []);
  return { state, change, undo, redo, reset, canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}
