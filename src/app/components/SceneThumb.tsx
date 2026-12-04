import { useEffect, useRef } from 'react';
import { drawFrame, prepare, SIZES, type Assets } from '@/engine/render';
import type { Project, Scene } from '@/engine/schema';
import { fonts } from '../lib/canvas';
import { cn } from '../lib/utils';

/** صورة مصغّرة لمشهد، بتترسم بنفس محرك الفيديو. */
export function SceneThumb({ project, scene, assets, at = 0.72, className }: { project: Project; scene: Scene; assets: Assets; at?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sig = JSON.stringify([scene, project.theme, project.ratio, project.font]);
  useEffect(() => {
    let off = false;
    const id = setTimeout(() => fonts().then(() => {
      const c = ref.current; if (!c || off) return;
      const prep = prepare({ ...project, scenes: [scene] }, undefined, 0.25);
      c.width = prep.W; c.height = prep.H;
      drawFrame(c.getContext('2d')!, prep, prep.timeline.total * at, assets, { captions: false });
    }), 40);
    return () => { off = true; clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, assets, at]);
  const [w, h] = SIZES[project.ratio];
  return <canvas ref={ref} className={cn('block w-full rounded-md bg-white', className)} style={{ aspectRatio: `${w}/${h}` }} />;
}
