import { ensureFonts } from '@/engine/fonts';
import { drawFrame, prepare, type Assets, type Prepared } from '@/engine/render';
import { parseProject, type AudioMap } from '@/engine/schema';

/**
 * صفحة الرندر: بتترسم فيها الفريمات واحد واحد وتتبعت لـ FFmpeg.
 * في التطبيق بتشتغل في نافذة مخفية، وفي الاختبارات بتشتغل في Chromium.
 */
declare global {
  interface Window {
    renderBridge?: { pushFrame(buf: ArrayBuffer): Promise<void>; progress?(done: number, total: number): void };
    __pushFrame?: (b64: string) => Promise<void>;
    studioRender: {
      init(project: unknown, audio: AudioMap, images: Record<string, string>, scale?: number): Promise<{ W: number; H: number; total: number }>;
      run(opts: { from?: number; to?: number; fps?: number; quality?: number }): Promise<number>;
      still(t: number): Promise<string>;
    };
  }
}

const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
let prep: Prepared | null = null;
const assets: Assets = { images: new Map() };

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

function toBlob(q: number): Promise<Blob> {
  return new Promise((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', q));
}

/** نسخة متزامنة: toBlob بيتأخر جدًا في النوافذ المخفية لأنه بيستنى وقت فراغ. */
function jpegBytes(q: number): ArrayBuffer {
  const s = atob(canvas.toDataURL('image/jpeg', q).slice(23));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out.buffer;
}

async function b64(blob: Blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

window.studioRender = {
  async init(project, audio, images, scale = 1) {
    await ensureFonts();
    const p = parseProject(project);
    prep = prepare(p, audio, scale);
    canvas.width = prep.W; canvas.height = prep.H;
    assets.images.clear();
    for (const [key, src] of Object.entries(images ?? {})) {
      try { assets.images.set(key, await loadImage(src)); } catch { /* صورة مش موجودة: المشهد يكمل من غيرها */ }
    }
    return { W: prep.W, H: prep.H, total: prep.timeline.total };
  },
  async run({ from = 0, to, fps, quality = 0.92 }) {
    if (!prep) throw new Error('init first');
    const f = fps ?? prep.project.fps;
    const end = to ?? prep.timeline.total;
    const n = Math.max(1, Math.round((end - from) * f));
    for (let i = 0; i < n; i++) {
      drawFrame(ctx, prep, from + i / f, assets);
      if (window.renderBridge) await window.renderBridge.pushFrame(jpegBytes(quality));
      else if (window.__pushFrame) await window.__pushFrame(await b64(await toBlob(quality)));
      window.renderBridge?.progress?.(i + 1, n);
    }
    return n;
  },
  async still(t) {
    if (!prep) throw new Error('init first');
    drawFrame(ctx, prep, t, assets);
    return canvas.toDataURL('image/png');
  },
};
document.title = 'ready';
