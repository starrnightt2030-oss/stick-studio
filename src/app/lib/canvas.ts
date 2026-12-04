import { useEffect, useState } from 'react';
import { ensureFonts } from '@/engine/fonts';
import type { Assets } from '@/engine/render';
import type { Project } from '@/engine/schema';
import { imageMap } from '@/shared/ipc';

let fontsReady: Promise<void> | null = null;
export const fonts = () => (fontsReady ??= ensureFonts());

const cache = new Map<string, Promise<HTMLImageElement | null>>();
function load(src: string) {
  if (!cache.has(src)) cache.set(src, new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  return cache.get(src)!;
}

/** يحمّل صور المشاهد ويرجّع Assets للمحرك، ويتحدث لما الصور تتغير. */
export function useAssets(project: Project | null): Assets {
  const [assets, setAssets] = useState<Assets>({ images: new Map() });
  const key = project ? JSON.stringify(imageMap(project)) : '';
  useEffect(() => {
    if (!project) return;
    let off = false;
    const map = imageMap(project);
    Promise.all(Object.entries(map).map(async ([k, src]) => [k, await load(src)] as const)).then((list) => {
      if (off) return;
      const images = new Map();
      for (const [k, img] of list) if (img) images.set(k, img);
      setAssets({ images });
    });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return assets;
}
