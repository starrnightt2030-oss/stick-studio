import { useMemo, useRef } from 'react';
import { Mic, Music2, Type, Volume2 } from 'lucide-react';
import type { AudioMap, Project } from '@/engine/schema';
import { buildTimeline } from '@/engine/timeline';
import { TYPE_META } from '../lib/labels';
import { cn, fmt } from '../lib/utils';

/** التايم لاين: المشاهد والصوت والكلام على الشاشة والمؤثرات. بيمشي من اليمين للشمال. */
export function Timeline({ project, audio, t, onSeek, selected, onSelect }: { project: Project; audio?: AudioMap; t: number; onSeek: (t: number) => void; selected: number; onSelect: (i: number) => void }) {
  const tl = useMemo(() => buildTimeline(project, audio), [project, audio]);
  const ref = useRef<HTMLDivElement>(null);
  const pct = (x: number) => `${(x / tl.total) * 100}%`;
  const seek = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (r.right - e.clientX) / r.width));
    onSeek(f * tl.total);
  };
  const ticks = Array.from({ length: Math.floor(tl.total / 5) + 1 }, (_, i) => i * 5);
  const Row = ({ icon: I, label, children }: { icon: typeof Mic; label: string; children: React.ReactNode }) => (
    <div className="flex h-7 items-center gap-2">
      <div className="flex w-20 shrink-0 items-center gap-1.5 text-[11px] text-dim"><I className="size-3.5" />{label}</div>
      <div className="relative h-full flex-1">{children}</div>
    </div>
  );
  return (
    <div className="select-none space-y-1 px-3 py-2">
      <div className="flex h-5 items-end gap-2">
        <div className="w-20 shrink-0" />
        <div className="relative h-full flex-1 text-[10px] text-dim">
          {ticks.map((s) => <span key={s} className="absolute bottom-0 translate-x-1/2 font-mono" style={{ right: pct(s) }}>{fmt(s)}</span>)}
        </div>
      </div>
      <div className="relative">
        <div ref={ref} className="absolute inset-y-0 left-0 right-[88px] z-10 cursor-col-resize" onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); seek(e); }} onPointerMove={(e) => e.buttons && seek(e)}>
          <div className="pointer-events-none absolute inset-y-[-6px] w-px bg-brand shadow-[0_0_8px_#F5A524]" style={{ right: pct(Math.min(t, tl.total)) }}>
            <div className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-brand" />
          </div>
        </div>
        <Row icon={Type} label="المشاهد">
          {tl.scenes.map((s) => {
            const m = TYPE_META[s.scene.type];
            return (
              <button key={s.scene.id} onClick={() => { onSelect(s.index); onSeek(s.start + 0.01); }}
                className={cn('absolute inset-y-0 z-20 overflow-hidden rounded-md border px-2 text-right text-[11px] font-medium', selected === s.index ? 'ring-1 ring-white/70' : '')}
                style={{ right: pct(s.start), width: `calc(${pct(s.duration)} - 2px)`, background: m.color + '22', borderColor: m.color + '66', color: m.color }}>
                <span className="truncate">{s.index + 1}. {s.scene.title}</span>
              </button>
            );
          })}
        </Row>
        <Row icon={Mic} label="التعليق">
          {tl.scenes.map((s) => {
            const d = audio?.[s.scene.id]?.duration;
            if (!s.scene.narration.trim()) return null;
            return <div key={s.scene.id} className={cn('absolute inset-y-1.5 rounded', d ? 'bg-sky-400/50' : 'bg-sky-400/15 border border-dashed border-sky-400/40')}
              style={{ right: pct(s.start + 0.25), width: pct(d ?? Math.max(0.5, s.duration - 0.7)) }} title={d ? 'صوت جاهز' : 'تقديري (الصوت لسه ماتولّدش)'} />;
          })}
        </Row>
        <Row icon={Volume2} label="المؤثرات">
          {tl.scenes.flatMap((s) => s.scene.sfx.map((x, j) => (
            <div key={s.scene.id + j} className="absolute top-1/2 size-2.5 -translate-y-1/2 translate-x-1/2 rotate-45 rounded-sm bg-eng-chart/80" style={{ right: pct(s.start + x.at) }} title={x.kind} />
          )))}
        </Row>
        <Row icon={Music2} label="الموسيقى">
          {project.music.file && <div className="absolute inset-y-2 left-0 right-0 rounded bg-fuchsia-400/25" />}
        </Row>
      </div>
    </div>
  );
}
