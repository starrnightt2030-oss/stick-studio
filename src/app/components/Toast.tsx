import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle } from 'lucide-react';

type T = { id: number; text: string; kind: 'ok' | 'err' };
let push: (t: T) => void = () => {};
export const toast = (text: string, kind: 'ok' | 'err' = 'ok') => push({ id: Date.now() + Math.random(), text, kind });

export function Toaster() {
  const [list, setList] = useState<T[]>([]);
  useEffect(() => { push = (t) => { setList((l) => [...l, t]); setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), t.kind === 'err' ? 6000 : 3200); }; }, []);
  return (
    <div className="pointer-events-none fixed bottom-5 left-5 z-[60] flex flex-col gap-2">
      <AnimatePresence>
        {list.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -20 }}
            className="flex max-w-sm items-center gap-2 rounded-xl border border-line2 bg-raised px-4 py-3 text-sm shadow-xl">
            {t.kind === 'ok' ? <CheckCircle2 className="size-4 text-eng-chart" /> : <AlertTriangle className="size-4 text-red-400" />}{t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
