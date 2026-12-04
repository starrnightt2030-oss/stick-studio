import { ICONS } from './paths';
import { clamp } from './ease';

const pathCache = new Map<string, Path2D>();
const lenCache = new Map<string, number>();

export function path2d(d: string): Path2D {
  let p = pathCache.get(d);
  if (!p) { p = new Path2D(d); pathCache.set(d, p); }
  return p;
}

/** طول المسار (لتأثير الرسم بالقلم). بيستخدم SVG لو متاح، وإلا تقدير. */
export function pathLength(d: string): number {
  let l = lenCache.get(d);
  if (l !== undefined) return l;
  try {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', d);
    l = el.getTotalLength();
  } catch {
    l = d.length * 3;
  }
  lenCache.set(d, l);
  return l;
}

export function pointAt(d: string, len: number): [number, number] | null {
  try {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', d);
    const p = el.getPointAtLength(len);
    return [p.x, p.y];
  } catch { return null; }
}

/**
 * يرسم مسار SVG، ولو progress < 1 بيترسم جزء منه بس (تأثير القلم).
 * box: حجم مساحة المسار الأصلية، size: الحجم على الشاشة.
 */
export function strokePath(ctx: CanvasRenderingContext2D, d: string, x: number, y: number, size: number, box: number, color: string, lineWidth: number, progress = 1) {
  if (!d) return;
  const k = size / box;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth / k;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (progress < 1) {
    const L = pathLength(d) + 1;
    ctx.setLineDash([L, L]);
    ctx.lineDashOffset = L * (1 - clamp(progress));
  }
  ctx.stroke(path2d(d));
  ctx.restore();
}

export interface IconOpts { progress?: number; fill?: string | null; lineWidth?: number; alpha?: number }

/** يرسم أيقونة/أداة من المكتبة متمركزة عند (cx, cy). */
export function drawIcon(ctx: CanvasRenderingContext2D, name: string, cx: number, cy: number, size: number, ink: string, o: IconOpts = {}) {
  const icon = ICONS[name];
  if (!icon) return;
  const prog = o.progress ?? 1;
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  const x = cx - size / 2, y = cy - size / 2;
  if (icon.fill && o.fill && prog > 0.6) {
    ctx.save();
    ctx.globalAlpha *= clamp((prog - 0.6) / 0.4);
    ctx.translate(x, y); ctx.scale(size / 48, size / 48);
    ctx.fillStyle = o.fill; ctx.fill(path2d(icon.fill));
    ctx.restore();
  }
  strokePath(ctx, icon.d, x, y, size, 48, ink, o.lineWidth ?? Math.max(2, size * 0.065), prog);
  ctx.restore();
}

/** خط عربي: نص بيتلف على أكتر من سطر حسب العرض. */
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function fontStr(family: string, size: number, weight = 700) {
  const w = family === 'Lalezar' ? 400 : weight;
  return `${w} ${Math.round(size)}px "${family}", "Readex Pro", "IBM Plex Sans Arabic", sans-serif`;
}

/**
 * نص عربي من اليمين للشمال، مع ظهور تدريجي (reveal من 0 لـ 1) من اليمين.
 * align: مكان النقطة x بالنسبة للسطر.
 */
export function drawRtlText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, opts: { font: string; color: string; align?: 'right' | 'center' | 'left'; reveal?: number; baseline?: CanvasTextBaseline }) {
  ctx.save();
  ctx.font = opts.font;
  ctx.direction = 'rtl';
  ctx.textBaseline = opts.baseline ?? 'middle';
  ctx.fillStyle = opts.color;
  const w = ctx.measureText(text).width;
  const align = opts.align ?? 'right';
  const right = align === 'right' ? x : align === 'center' ? x + w / 2 : x + w;
  if (opts.reveal !== undefined && opts.reveal < 1) {
    const r = clamp(opts.reveal);
    ctx.beginPath();
    ctx.rect(right - w * r - 4, y - 4000, w * r + 8, 8000);
    ctx.clip();
  }
  ctx.textAlign = 'right';
  ctx.fillText(text, right, y);
  ctx.restore();
  return w;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
