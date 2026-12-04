import type { Project, Scene, TextOverlay, AudioMap } from './schema';
import { THEME_MAP, KINETIC_PALETTES, type Theme } from './theme';
import { BACKGROUNDS, ICONS } from './paths';
import { characterState, drawCharacter, FIGURE_HEIGHT } from './stickman';
import { drawIcon, drawRtlText, fontStr, roundRect, strokePath, wrapLines, pointAt, pathLength } from './draw';
import { buildCaptions, buildTimeline, type Caption, type TimedScene } from './timeline';
import { clamp, easeInOut, easeOut, easeOutBack, lerp, phase, slam } from './ease';

export interface Assets { images: Map<string, CanvasImageSource & { width: number; height: number }> }
export interface Prepared { project: Project; timeline: ReturnType<typeof buildTimeline>; captions: Caption[]; W: number; H: number; theme: Theme }

export const SIZES = { '16:9': [1920, 1080], '9:16': [1080, 1920] } as const;

export function prepare(project: Project, audio?: AudioMap, scale = 1): Prepared {
  const [w, h] = SIZES[project.ratio];
  return { project, timeline: buildTimeline(project, audio), captions: buildCaptions(project, audio), W: Math.round(w * scale), H: Math.round(h * scale), theme: THEME_MAP[project.theme] };
}

interface Ctx { c: CanvasRenderingContext2D; W: number; H: number; u: number; portrait: boolean; theme: Theme; font: string; assets?: Assets }

const TRANSITION = 0.35;

/** يرسم فريم كامل في اللحظة t (بالثواني من أول الفيديو). */
export function drawFrame(c: CanvasRenderingContext2D, prep: Prepared, t: number, assets?: Assets, opts: { captions?: boolean; safeArea?: boolean } = {}) {
  const { W, H, theme, project, timeline } = prep;
  const x: Ctx = { c, W, H, u: Math.min(W, H) / 1080, portrait: H > W, theme, font: project.font, assets };
  const list = timeline.scenes;
  const idx = Math.max(0, list.findIndex((s) => t < s.end));
  const cur = idx === -1 ? list[list.length - 1] : list[idx];
  const local = t - cur.start;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.clearRect(0, 0, W, H);
  if (local < TRANSITION && cur.index > 0) {
    const prev = list[cur.index - 1];
    drawScene(x, prev, prev.duration);
    c.globalAlpha = easeInOut(local / TRANSITION);
  }
  drawScene(x, cur, local);
  c.globalAlpha = 1;
  if (theme.finish === 'tv') tvFinish(x);
  if (opts.captions ?? project.captions.enabled) drawCaption(x, prep.captions, t, project.captions.font);
  if (opts.safeArea) { c.strokeStyle = 'rgba(59,130,246,.5)'; c.setLineDash([8, 8]); c.lineWidth = 2; c.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9); c.setLineDash([]); }
  c.restore();
}

function drawScene(x: Ctx, ts: TimedScene, local: number) {
  const s = ts.scene;
  switch (s.type) {
    case 'kinetic': return kineticScene(x, s, local, ts.duration);
    case 'chart': return chartScene(x, s, local, ts.duration);
    case 'whiteboard': return whiteboardScene(x, s, local, ts.duration);
    default: return stickScene(x, s, local, ts.duration, ts.index);
  }
}

function paper(x: Ctx, color = x.theme.paper, grid = x.theme.grid) {
  const { c, W, H, u } = x;
  c.fillStyle = color; c.fillRect(0, 0, W, H);
  if (grid) {
    c.save(); c.strokeStyle = grid; c.lineWidth = Math.max(1, u * 1.2); c.beginPath();
    const g = 54 * u;
    for (let i = g; i < W; i += g) { c.moveTo(i, 0); c.lineTo(i, H); }
    for (let j = g; j < H; j += g) { c.moveTo(0, j); c.lineTo(W, j); }
    c.stroke(); c.restore();
  }
}

function drawImageCover(x: Ctx, src: string) {
  const img = x.assets?.images.get(src);
  if (!img) return;
  const { c, W, H } = x;
  const k = Math.max(W / img.width, H / img.height);
  const w = img.width * k, h = img.height * k;
  c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

function stickScene(x: Ctx, s: Scene, t: number, dur: number, index: number) {
  const { c, W, H, u, theme, portrait } = x;
  paper(x);
  if (s.image) drawImageCover(x, s.image);
  const groundY = H * (portrait ? 0.7 : 0.84);
  const zf = s.camera?.zoomFrom ?? 1, zt = s.camera?.zoomTo ?? 1.04;
  const z = lerp(zf, zt, easeInOut(t / dur));
  c.save();
  const fx = W / 2, fy = groundY - H * 0.25;
  c.translate(fx, fy); c.scale(z, z); c.translate(-fx, -fy);
  const bg = BACKGROUNDS[s.background];
  if (bg) {
    const k = portrait ? W / 1000 : W / 1600;
    c.save(); c.globalAlpha *= 0.9;
    strokePath(c, bg, (W - 1600 * k) / 2, groundY - 750 * k, 1600 * k, 1600, theme.ink, 4 * u);
    c.restore();
  } else if (!s.image) {
    c.save(); c.strokeStyle = theme.ink; c.lineWidth = 4 * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(W * 0.05, groundY + 2 * u); c.lineTo(W * 0.95, groundY + 2 * u); c.stroke(); c.restore();
  }
  // الأدوات
  for (const p of s.props) {
    const icon = ICONS[p.kind];
    const big = icon?.size ?? 1;
    const size = 150 * u * p.scale * big;
    const k = phase(t, p.at, p.enter === 'draw' ? 1.2 : 0.45);
    if (k <= 0 && p.enter !== 'none') continue;
    const sc = p.enter === 'pop' ? easeOutBack(k) : 1;
    const alpha = p.enter === 'fade' ? k : 1;
    const px = p.x * W, py = big > 1.5 ? groundY - size / 2 + size * 0.04 : p.y * H;
    c.save(); c.translate(px, py); c.scale(sc, sc);
    drawIcon(c, p.kind, 0, 0, size, theme.ink, { progress: p.enter === 'draw' ? k : 1, fill: p.accent ? theme.accent : theme.soft, alpha, lineWidth: Math.max(3, 6 * u) });
    if (p.label) drawRtlText(c, p.label, 0, size * 0.62, { font: fontStr(x.font, 34 * u, 700), color: theme.ink, align: 'center' });
    c.restore();
  }
  // الشخصيات
  const figScale = (portrait ? W * 0.62 : H * 0.44) / FIGURE_HEIGHT;
  s.characters.forEach((ch, i) => {
    const st = characterState(ch, t, dur, i * 7 + index);
    const res = drawCharacter(c, ch, st, theme, st.x * W, groundY, figScale * ch.scale);
    if ((ch.toPose ?? ch.pose) === 'phone' || ch.pose === 'phone') drawIcon(c, 'phone', res.hand[0], res.hand[1] - 10 * u, 62 * u * ch.scale, theme.ink, { fill: theme.accent, lineWidth: 4 * u });
  });
  c.restore();
  if (s.text) overlayText(x, s.text, t);
}

function overlayText(x: Ctx, o: TextOverlay, t: number) {
  const { c, W, H, u, theme, portrait } = x;
  const k = phase(t, o.at, o.anim === 'type' ? 0.9 : 0.5);
  if (k <= 0 && o.anim !== 'none') return;
  const sizes = { headline: 60, keyword: portrait ? 92 : 104, subtitle: 46, big: portrait ? 120 : 140 } as const;
  let size = sizes[o.kind] * u;
  const maxW = W * (portrait ? 0.84 : 0.62);
  c.save();
  c.font = fontStr(x.font, size, 800);
  let lines = wrapLines(c, o.content, maxW);
  while (lines.length > 2 && size > 30 * u) { size *= 0.88; c.font = fontStr(x.font, size, 800); lines = wrapLines(c, o.content, maxW); }
  const lh = size * 1.3;
  const blockW = Math.max(...lines.map((l) => c.measureText(l).width));
  const blockH = lines.length * lh;
  const pad = 0.06;
  let ax: number, ay: number, align: 'right' | 'center' = 'right';
  switch (o.pos) {
    case 'top': ax = W / 2; ay = H * (portrait ? 0.14 : 0.13); align = 'center'; break;
    case 'center': ax = W / 2; ay = H * 0.42 - blockH / 2; align = 'center'; break;
    case 'bottom': ax = W / 2; ay = H * 0.66 - blockH; align = 'center'; break;
    case 'top-left': ax = W * pad + blockW; ay = H * 0.1; break;
    default: ax = W * (1 - pad); ay = H * 0.1;
  }
  let sc = 1, alpha = 1;
  if (o.anim === 'slam') { sc = lerp(1.7, 1, slam(k)); alpha = clamp(k * 3); }
  if (o.anim === 'pop') { sc = easeOutBack(k); }
  if (o.anim === 'fade') { alpha = k; }
  const cx = align === 'center' ? ax : ax - blockW / 2;
  c.translate(cx, ay + blockH / 2); c.scale(sc, sc); c.translate(-cx, -(ay + blockH / 2));
  c.globalAlpha *= alpha;
  lines.forEach((line, i) => {
    const y = ay + i * lh + lh / 2;
    const w = c.measureText(line).width;
    const right = align === 'center' ? ax + w / 2 : ax;
    const reveal = o.anim === 'type' ? clamp(k * lines.length - i) : 1;
    if (o.kind === 'headline' || o.kind === 'subtitle') {
      const padX = size * 0.4, padY = size * 0.18;
      c.save(); c.fillStyle = o.kind === 'headline' ? theme.ink : theme.head;
      roundRect(c, right - w - padX, y - lh / 2 + padY * 0.3, w + padX * 2, lh - padY * 0.6, size * 0.18); c.fill();
      if (o.kind === 'subtitle') { c.strokeStyle = theme.ink; c.lineWidth = 3 * u; c.stroke(); }
      c.restore();
      drawRtlText(c, line, right, y + size * 0.04, { font: fontStr(x.font, size, 800), color: o.kind === 'headline' ? theme.paper : theme.ink, reveal });
    } else if (o.kind === 'keyword') {
      const mk = clamp(k * 1.6 - 0.3);
      c.save(); c.fillStyle = theme.id === 'night' ? theme.accent : '#F5A524'; c.globalAlpha *= theme.id === 'night' ? 0.55 : 0.9;
      c.fillRect(right - w * mk - size * 0.1, y + size * 0.05, w * mk + size * 0.2, size * 0.36); c.restore();
      drawRtlText(c, line, right, y, { font: fontStr(x.font, size, 800), color: theme.ink, reveal });
    } else {
      c.save(); c.lineJoin = 'round'; c.strokeStyle = theme.paper; c.lineWidth = size * 0.16; c.font = fontStr(x.font, size, 800); c.direction = 'rtl'; c.textAlign = 'right'; c.textBaseline = 'middle';
      c.strokeText(line, right, y); c.restore();
      drawRtlText(c, line, right, y, { font: fontStr(x.font, size, 800), color: theme.ink, reveal });
    }
  });
  c.restore();
}

function whiteboardScene(x: Ctx, s: Scene, t: number, dur: number) {
  const { c, W, H, u, portrait } = x;
  const ink = '#1F2937', accent = '#2563EB';
  paper(x, '#FFFFFF', undefined);
  const wb = s.whiteboard ?? { layout: 'single' as const, items: [{ icon: 'bulb' as const, label: s.title }], title: undefined };
  const n = wb.items.length;
  const titleEnd = wb.title ? 0.9 : 0;
  if (wb.title) drawRtlText(c, wb.title, W / 2, H * (portrait ? 0.12 : 0.14), { font: fontStr(x.font, (portrait ? 72 : 78) * u, 800), color: ink, align: 'center', reveal: easeOut(phase(t, 0.1, 0.8)) });
  const span = Math.max(1.2, (dur - titleEnd - 0.8) / n);
  const pos: [number, number][] = [];
  const iconSize = (n === 1 ? 320 : portrait ? 210 : n > 3 ? 190 : 230) * u;
  for (let i = 0; i < n; i++) {
    if (wb.layout === 'list') pos.push([W * (portrait ? 0.78 : 0.7), H * (0.3 + (i + 0.5) * (0.6 / n))]);
    else if (n === 1) pos.push([W / 2, H * 0.5]);
    else if (portrait) pos.push([W / 2, H * (0.27 + i * (0.62 / n))]);
    else pos.push([W * (0.86 - i * (0.72 / (n - 1))), H * 0.52]); // من اليمين للشمال
  }
  let pen: [number, number] | null = null;
  wb.items.forEach((it, i) => {
    const st = titleEnd + i * span;
    const pr = phase(t, st, Math.min(1.4, span * 0.6));
    if (pr <= 0) return;
    const [px, py] = pos[i];
    const sz = wb.layout === 'list' ? iconSize * 0.55 : iconSize;
    drawIcon(c, it.icon, px, py, sz, ink, { progress: pr, fill: i === n - 1 ? '#DBEAFE' : '#F3F4F6', lineWidth: 6 * u });
    if (pr < 1) {
      const icon = ICONS[it.icon];
      const p = icon ? pointAt(icon.d, pathLength(icon.d) * pr) : null;
      if (p) pen = [px - sz / 2 + (p[0] * sz) / 48, py - sz / 2 + (p[1] * sz) / 48];
    }
    const lr = phase(t, st + Math.min(1.4, span * 0.6) * 0.8, 0.7);
    if (it.label && lr > 0) {
      if (wb.layout === 'list') drawRtlText(c, it.label, px - sz * 0.75, py, { font: fontStr(x.font, 54 * u, 700), color: ink, align: 'right', reveal: lr });
      else drawRtlText(c, it.label, px, py + sz * 0.68, { font: fontStr(x.font, (n > 3 ? 40 : 48) * u, 700), color: ink, align: 'center', reveal: lr });
    }
    if (wb.layout === 'flow' && i < n - 1) {
      const ar = phase(t, st + span * 0.75, 0.5);
      if (ar > 0) {
        const [nx, ny] = pos[i + 1];
        c.save(); c.strokeStyle = accent; c.lineWidth = 6 * u; c.lineCap = 'round';
        if (portrait) {
          const y0 = py + iconSize * 0.62, y1 = ny - iconSize * 0.62; const ye = lerp(y0, y1, ar);
          c.beginPath(); c.moveTo(px, y0 + 40 * u); c.lineTo(px, ye); c.stroke();
          if (ar > 0.95) { c.beginPath(); c.moveTo(px - 16 * u, ye - 16 * u); c.lineTo(px, ye); c.lineTo(px + 16 * u, ye - 16 * u); c.stroke(); }
        } else {
          const x0 = px - iconSize * 0.62, x1 = nx + iconSize * 0.62; const xe = lerp(x0, x1, ar);
          c.beginPath(); c.moveTo(x0, py); c.lineTo(xe, py); c.stroke();
          if (ar > 0.95) { c.beginPath(); c.moveTo(xe + 18 * u, py - 18 * u); c.lineTo(xe, py); c.lineTo(xe + 18 * u, py + 18 * u); c.stroke(); }
        }
        c.restore();
      }
    }
  });
  if (pen) drawPen(c, pen[0], pen[1], u);
  if (s.text) overlayText({ ...x, theme: { ...x.theme, ink, paper: '#FFFFFF', head: '#FFFFFF', id: 'classic' } }, s.text, t);
}

function drawPen(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  c.save(); c.translate(x, y); c.rotate(-0.6);
  c.fillStyle = '#111827';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(14 * u, -10 * u); c.lineTo(110 * u, -10 * u); c.lineTo(110 * u, 10 * u); c.lineTo(14 * u, 10 * u); c.closePath(); c.fill();
  c.fillStyle = '#2563EB'; c.fillRect(70 * u, -10 * u, 40 * u, 20 * u);
  c.restore();
}

function kineticScene(x: Ctx, s: Scene, t: number, dur: number) {
  const { c, W, H, u, portrait } = x;
  const k = s.kinetic ?? { main: s.title || s.narration.split(' ').slice(0, 3).join(' '), palette: 'yellow' as const, kicker: undefined, sub: undefined };
  const pal = KINETIC_PALETTES[k.palette] ?? KINETIC_PALETTES.yellow;
  c.fillStyle = pal.bg; c.fillRect(0, 0, W, H);
  const right = W * (portrait ? 0.9 : 0.88);
  const drift = lerp(1, 1.025, t / dur);
  c.save(); c.translate(W / 2, H / 2); c.scale(drift, drift); c.translate(-W / 2, -H / 2);
  let size = (portrait ? 190 : 220) * u;
  c.font = fontStr(x.font, size, 800);
  const maxW = W * (portrait ? 0.82 : 0.76);
  let lines = wrapLines(c, k.main, maxW);
  while ((lines.length > 2 || Math.max(...lines.map((l) => c.measureText(l).width)) > maxW) && size > 60 * u) { size *= 0.9; c.font = fontStr(x.font, size, 800); lines = wrapLines(c, k.main, maxW); }
  const lh = size * 1.12;
  const blockH = lines.length * lh;
  const top = H * (portrait ? 0.42 : 0.47) - blockH / 2;
  if (k.kicker) {
    const kk = phase(t, 0.05, 0.4);
    c.save(); c.globalAlpha *= kk;
    drawRtlText(c, k.kicker, right, top - 50 * u + (1 - easeOut(kk)) * 20 * u, { font: fontStr(x.font, 44 * u, 700), color: pal.fg });
    c.restore();
  }
  lines.forEach((line, i) => {
    const kk = phase(t, 0.25 + i * 0.22, 0.5);
    if (kk <= 0) return;
    const y = top + i * lh + lh / 2;
    const sc = lerp(1.5, 1, slam(kk));
    c.save(); c.globalAlpha *= clamp(kk * 3);
    const w = (c.font = fontStr(x.font, size, 800), c.measureText(line).width);
    c.translate(right - w / 2, y); c.scale(sc, sc); c.translate(-(right - w / 2), -y);
    drawRtlText(c, line, right, y, { font: fontStr(x.font, size, 800), color: pal.fg });
    c.restore();
    if (i === lines.length - 1) {
      const mk = easeOut(phase(t, 0.6 + i * 0.22, 0.45));
      c.fillStyle = pal.mark; c.fillRect(right - w * mk, y + lh * 0.48, w * mk, 14 * u);
    }
  });
  if (k.sub) {
    const kk = phase(t, 0.9, 0.5);
    if (kk > 0) {
      c.save(); c.globalAlpha *= kk;
      c.font = fontStr(x.font, 58 * u, 700);
      const subLines = wrapLines(c, k.sub, maxW);
      subLines.slice(0, 2).forEach((l, i) => drawRtlText(c, l, right, top + blockH + 70 * u + i * 72 * u + (1 - easeOut(kk)) * 30 * u, { font: fontStr(x.font, 58 * u, 700), color: pal.sub }));
      c.restore();
    }
  }
  c.restore();
}

function chartScene(x: Ctx, s: Scene, t: number, dur: number) {
  const { c, W, H, u, theme, portrait } = x;
  paper(x, theme.paper, undefined);
  const ch = s.chart ?? { kind: 'number' as const, items: [{ label: s.title, value: 100 }], unit: '%', title: undefined, highlight: undefined };
  const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('ar-EG') : (Math.round(v * 10) / 10).toLocaleString('ar-EG'));
  if (ch.title) drawRtlText(c, ch.title, W * (portrait ? 0.9 : 0.9), H * 0.13, { font: fontStr(x.font, 66 * u, 800), color: theme.ink, reveal: easeOut(phase(t, 0.1, 0.6)) });
  if (ch.kind === 'number') {
    const it = ch.items[0];
    const k = easeOut(phase(t, 0.3, Math.min(1.6, dur * 0.5)));
    drawRtlText(c, fmt(it.value * k) + (ch.unit ? ' ' + ch.unit : ''), W / 2, H * 0.47, { font: fontStr(x.font, (portrait ? 230 : 260) * u, 800), color: theme.accent, align: 'center' });
    const lk = phase(t, 0.8, 0.6);
    if (lk > 0) drawRtlText(c, it.label, W / 2, H * 0.66, { font: fontStr(x.font, 64 * u, 700), color: theme.ink, align: 'center', reveal: lk });
    return;
  }
  const n = ch.items.length;
  const max = Math.max(...ch.items.map((i) => i.value), 1);
  const hi = ch.highlight ?? ch.items.reduce((b, it, i, a) => (it.value > a[b].value ? i : b), 0);
  const areaL = W * 0.12, areaR = W * 0.88, base = H * (portrait ? 0.7 : 0.76), maxH = H * (portrait ? 0.4 : 0.5);
  const slot = (areaR - areaL) / n, bw = Math.min(slot * 0.56, 180 * u);
  c.save(); c.strokeStyle = theme.ink; c.lineWidth = 4 * u; c.globalAlpha *= easeOut(phase(t, 0, 0.4));
  c.beginPath(); c.moveTo(areaL - 20 * u, base); c.lineTo(areaR + 20 * u, base); c.stroke(); c.restore();
  ch.items.forEach((it, i) => {
    const cx = areaR - slot * (i + 0.5); // من اليمين
    const k = easeOut(phase(t, 0.4 + i * 0.3, 0.7));
    const h = (it.value / max) * maxH * k;
    c.fillStyle = i === hi ? theme.accent : theme.id === 'night' ? '#4B5563' : '#C9C9C2';
    roundRect(c, cx - bw / 2, base - h, bw, Math.max(h, 0.1), 10 * u); c.fill();
    if (k > 0) {
      drawRtlText(c, fmt(it.value * k) + (ch.unit ? ' ' + ch.unit : ''), cx, base - h - 36 * u, { font: fontStr(x.font, (i === hi ? 52 : 42) * u, 800), color: i === hi ? theme.accent : theme.ink, align: 'center' });
      drawRtlText(c, it.label, cx, base + 48 * u, { font: fontStr(x.font, 38 * u, 600), color: theme.ink, align: 'center', reveal: k });
    }
  });
  if (s.text) overlayText(x, s.text, t);
}

function tvFinish(x: Ctx) {
  const { c, W, H, u } = x;
  c.save();
  c.globalAlpha = 0.07; c.fillStyle = '#000';
  for (let y = 0; y < H; y += 4 * u) c.fillRect(0, y, W, Math.max(1, 1.4 * u));
  c.globalAlpha = 1;
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.restore();
}

function drawCaption(x: Ctx, caps: Caption[], t: number, family: string) {
  const cap = caps.find((cp) => t >= cp.start && t < cp.end);
  if (!cap) return;
  const { c, W, H, u, theme, portrait } = x;
  const size = (portrait ? 54 : 46) * u;
  c.save();
  c.font = fontStr(family, size, 700);
  const lines = wrapLines(c, cap.text, W * (portrait ? 0.84 : 0.7)).slice(0, 2);
  const lh = size * 1.35;
  const yBase = portrait ? H * 0.8 : H - 56 * u - lines.length * lh;
  lines.forEach((line, i) => {
    const w = c.measureText(line).width;
    const y = yBase + i * lh;
    c.fillStyle = theme.captionBg;
    roundRect(c, W / 2 - w / 2 - 22 * u, y, w + 44 * u, lh, 12 * u); c.fill();
    drawRtlText(c, line, W / 2, y + lh / 2 + size * 0.04, { font: fontStr(family, size, 700), color: theme.captionFg, align: 'center' });
  });
  c.restore();
}

export const FONT_FAMILIES = ['Readex Pro', 'Cairo', 'Lalezar', 'Tajawal', 'IBM Plex Sans Arabic'];
