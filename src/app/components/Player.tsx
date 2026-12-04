import { useEffect, useMemo, useRef } from 'react';
import { Maximize2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { drawFrame, prepare, type Assets } from '@/engine/render';
import type { AudioMap, Project } from '@/engine/schema';
import { AUDIO_LEAD, sceneAt } from '@/engine/timeline';
import { fileUrl } from '@/shared/ipc';
import { fonts } from '../lib/canvas';
import { cn, fmt } from '../lib/utils';
import { Button } from './ui/button';

export type VoiceSource = { kind: 'scenes'; map: AudioMap } | { kind: 'single'; file: string; offsets: Record<string, number>; map: AudioMap } | null;

interface Props {
  project: Project; assets: Assets; voice: VoiceSource;
  t: number; onTime: (t: number) => void; playing: boolean; onPlaying: (v: boolean) => void;
  safeArea?: boolean; className?: string;
}

/** مشغّل المعاينة: نفس محرك الرسم بتاع التصدير، مع الصوت لو اتولّد. */
export function Player({ project, assets, voice, t, onTime, playing, onPlaying, safeArea, className }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const audioMap = voice?.map;
  const prep = useMemo(() => prepare(project, audioMap, 0.5), [project, audioMap]);
  const total = prep.timeline.total;
  const tRef = useRef(t); tRef.current = t;

  useEffect(() => { fonts().then(() => draw(tRef.current)); }, [prep, assets, safeArea]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { draw(t); }, [t]); // eslint-disable-line react-hooks/exhaustive-deps

  function draw(time: number) {
    const c = canvas.current; if (!c) return;
    if (c.width !== prep.W) { c.width = prep.W; c.height = prep.H; }
    drawFrame(c.getContext('2d', { alpha: false })!, prep, Math.min(time, total - 1e-3), assets, { safeArea });
  }

  useEffect(() => {
    if (!playing) { audio.current?.pause(); return; }
    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const next = tRef.current + (now - last) / 1000; last = now;
      if (next >= total) { onTime(total); onPlaying(false); return; }
      onTime(next); syncAudio(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]); // eslint-disable-line react-hooks/exhaustive-deps

  function syncAudio(time: number) {
    const a = audio.current; if (!a || !voice) return;
    const cur = sceneAt(prep.timeline, time);
    const local = time - cur.start - AUDIO_LEAD;
    const info = voice.map[cur.scene.id];
    let src: string | undefined; let pos = local;
    if (voice.kind === 'scenes') src = info?.file;
    else { src = voice.file; pos = (voice.offsets[cur.scene.id] ?? 0) + local; }
    if (!src || !info || local < 0 || local > info.duration) { if (!a.paused) a.pause(); return; }
    const url = fileUrl(src);
    if (a.dataset.src !== url) { a.dataset.src = url; a.src = url; }
    if (Math.abs(a.currentTime - pos) > 0.3) a.currentTime = pos;
    if (a.paused) a.play().catch(() => {});
  }

  const cur = sceneAt(prep.timeline, Math.min(t, total - 1e-3));
  const jump = (d: number) => { const i = Math.max(0, Math.min(prep.timeline.scenes.length - 1, cur.index + d)); onTime(prep.timeline.scenes[i].start + 0.01); };

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="checker relative flex min-h-0 flex-1 items-center justify-center p-4">
        <canvas ref={canvas} onClick={() => onPlaying(!playing)} className="max-h-full max-w-full cursor-pointer rounded-lg shadow-[0_20px_60px_-20px_#000,0_0_0_1px_#ffffff14]" style={{ aspectRatio: `${prep.W}/${prep.H}` }} />
        <audio ref={audio} preload="auto" />
      </div>
      <div dir="ltr" className="flex items-center gap-2 border-t border-line px-3 py-2">
        <Button size="icon" variant="ghost" onClick={() => jump(-1)} title="المشهد اللي قبل"><SkipBack /></Button>
        <Button size="icon" variant="primary" className="rounded-full" onClick={() => { if (t >= total - 0.05) onTime(0); onPlaying(!playing); }} title="تشغيل / إيقاف (Space)">{playing ? <Pause /> : <Play />}</Button>
        <Button size="icon" variant="ghost" onClick={() => jump(1)} title="المشهد اللي بعد"><SkipForward /></Button>
        <span className="font-mono text-xs tabular-nums text-muted">{fmt(t)} / {fmt(total)}</span>
        <div className="flex-1" />
        <span dir="rtl" className="truncate text-xs text-dim">مشهد {cur.index + 1}: {cur.scene.title}</span>
        <Button size="icon" variant="ghost" title="ملء الشاشة" onClick={() => canvas.current?.requestFullscreen?.()}><Maximize2 /></Button>
      </div>
    </div>
  );
}
