import type { Scene } from '@/engine/schema';
import { Dialog } from '../components/ui/dialog';
import { TYPE_META } from '../lib/labels';

export function SceneTypeDialog({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (v: boolean) => void; onPick: (t: Scene['type']) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="مشهد جديد" description="اختار نوع المشهد. تقدر تغيّره بعدين.">
      <div className="grid grid-cols-2 gap-3">
        {(Object.entries(TYPE_META) as [Scene['type'], (typeof TYPE_META)[keyof typeof TYPE_META]][]).map(([k, m]) => (
          <button key={k} onClick={() => { onPick(k); onOpenChange(false); }} className="group rounded-xl border border-line2 bg-card p-4 text-right transition hover:-translate-y-0.5" style={{ ['--c' as string]: m.color }}>
            <div className="mb-3 flex size-10 items-center justify-center rounded-lg" style={{ background: m.color + '1f', color: m.color }}><m.icon className="size-5" /></div>
            <div className="font-display font-semibold group-hover:text-[var(--c)]">{m.label}</div>
            <div className="mt-1 text-xs text-dim">{m.desc}</div>
          </button>
        ))}
      </div>
    </Dialog>
  );
}
