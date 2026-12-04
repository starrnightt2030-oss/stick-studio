import type { Character } from './schema';
import type { Theme } from './theme';
import { clamp, easeInOut, lerp, wobble } from './ease';

type Pt = [number, number];
export interface Skeleton { head: Pt; neck: Pt; hip: Pt; eL: Pt; hL: Pt; eR: Pt; hR: Pt; kL: Pt; fL: Pt; kR: Pt; fR: Pt }

/** طول الجسم المرجعي (من فوق الراس لتحت الرجل) بالوحدات الداخلية. */
export const FIGURE_HEIGHT = 318;
const HEAD_R = 26;

const base: Skeleton = {
  head: [0, -170], neck: [0, -142], hip: [0, 0],
  eL: [-22, -100], hL: [-30, -52], eR: [22, -100], hR: [30, -52],
  kL: [-14, 60], fL: [-22, 120], kR: [14, 60], fR: [22, 120],
};

const P = (o: Partial<Skeleton>): Skeleton => ({ ...base, ...o });

/** وضعيات جاهزة. "R" هي الإيد/الرجل اللي في اتجاه وش الشخصية. */
export const POSE_TABLE: Record<string, Skeleton> = {
  stand: base,
  wave: P({ eR: [44, -148], hR: [58, -205] }),
  point: P({ eR: [52, -132], hR: [110, -142] }),
  present: P({ eR: [48, -120], hR: [96, -160] }),
  think: P({ eR: [34, -108], hR: [12, -160], eL: [-18, -92], hL: [20, -98], head: [4, -170] }),
  cheer: P({ eL: [-42, -172], hL: [-58, -228], eR: [42, -172], hR: [58, -228] }),
  shrug: P({ eL: [-46, -108], hL: [-64, -142], eR: [46, -108], hR: [64, -142] }),
  sad: P({ head: [10, -160], neck: [6, -136], eL: [-14, -92], hL: [-14, -40], eR: [18, -92], hR: [18, -40] }),
  shock: P({ eL: [-52, -150], hL: [-36, -194], eR: [52, -150], hR: [36, -194], kL: [-22, 60], fL: [-36, 120], kR: [22, 60], fR: [36, 120] }),
  sit: P({ hip: [0, 6], eL: [-6, -66], hL: [40, -28], eR: [12, -70], hR: [52, -34], kL: [62, 2], fL: [64, 120], kR: [56, 8], fR: [58, 120] }),
  phone: P({ eR: [32, -112], hR: [16, -168] }),
  hold: P({ eL: [-12, -98], hL: [40, -92], eR: [26, -98], hR: [64, -96] }),
  facepalm: P({ eR: [30, -112], hR: [4, -170], head: [6, -166] }),
  crossed: P({ eL: [-30, -96], hL: [22, -110], eR: [30, -92], hR: [-22, -106] }),
  run: base,
  walk: base,
};

function mix(a: Skeleton, b: Skeleton, t: number): Skeleton {
  const out = {} as Skeleton;
  (Object.keys(a) as (keyof Skeleton)[]).forEach((k) => { out[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)]; });
  return out;
}

function gait(phaseT: number, run: boolean): Partial<Skeleton> {
  const s = Math.sin(phaseT), c = Math.cos(phaseT);
  const stride = run ? 46 : 30, lift = run ? 26 : 14;
  const leg = (sg: number): [Pt, Pt] => {
    const sw = s * sg;
    const knee: Pt = [sw * stride * 0.6 + (run ? 10 : 0), 58 - Math.max(0, c * sg) * lift];
    const foot: Pt = [sw * stride, 120 - Math.max(0, c * sg) * lift * 1.4];
    return [knee, foot];
  };
  const [kR, fR] = leg(1), [kL, fL] = leg(-1);
  const arm = (sg: number): [Pt, Pt] => [[-s * sg * (run ? 30 : 18), -100], [-s * sg * (run ? 46 : 26) + (run ? 20 : 0), run ? -78 : -54]];
  const [eR, hR] = arm(1), [eL, hL] = arm(-1);
  return { kR, fR, kL, fL, eR, hR, eL, hL, head: [run ? 12 : 3, -170], neck: [run ? 8 : 2, -142] };
}

export interface CharState { skel: Skeleton; x: number; bob: number; mouthOpen: number; blink: boolean }

/** يحسب شكل الشخصية في لحظة `t` (بالثواني من بداية المشهد). */
export function characterState(ch: Character, t: number, dur: number, seed = 0): CharState {
  const fromPose = POSE_TABLE[ch.pose] ?? base;
  let skel = fromPose;
  if (ch.toPose) {
    const at = dur * 0.45;
    skel = mix(fromPose, POSE_TABLE[ch.toPose] ?? base, easeInOut((t - at) / 0.45));
  }
  const moving = ch.action === 'walk' || ch.action === 'run' || ch.pose === 'walk' || ch.pose === 'run';
  const isRun = ch.action === 'run' || ch.pose === 'run';
  let x = ch.x;
  if (moving) {
    skel = { ...skel, ...gait(t * (isRun ? 11 : 7), isRun) };
    if (ch.toX !== undefined) x = lerp(ch.x, ch.toX, clamp(t / Math.max(dur * 0.85, 0.5)));
  } else if (ch.toX !== undefined) {
    x = lerp(ch.x, ch.toX, easeInOut(t / Math.max(dur * 0.6, 0.5)));
  }
  let bob = Math.sin(t * 2.2 + seed) * 2.2; // تنفس
  if (ch.action === 'jump') bob = -Math.abs(Math.sin(t * 4.2)) * 60;
  if (moving) bob = -Math.abs(Math.sin(t * (isRun ? 11 : 7))) * (isRun ? 10 : 5);
  if (ch.action === 'nod') skel = { ...skel, head: [skel.head[0], skel.head[1] + Math.max(0, Math.sin(t * 6)) * 7] };
  let mouthOpen = 0;
  if (ch.action === 'talk') {
    mouthOpen = Math.max(0, Math.sin(t * 17 + seed)) * (0.6 + 0.4 * Math.sin(t * 5.3));
    const g = Math.sin(t * 3.1 + seed) * 10;
    skel = { ...skel, hR: [skel.hR[0] + g, skel.hR[1] - Math.abs(g)], head: [skel.head[0] + wobble(t, seed) * 2, skel.head[1]] };
  }
  const cyc = (t + seed * 1.37) % 3.4;
  const blink = cyc > 3.25;
  return { skel, x, bob, mouthOpen, blink };
}

/** رسم الوش حسب الإحساس. (cx,cy) مركز الراس، r نص القطر. */
export function drawFace(ctx: CanvasRenderingContext2D, emotion: string, cx: number, cy: number, r: number, ink: string, mouthOpen = 0, blink = false) {
  const k = r / 12;
  const X = (v: number) => cx + v * k, Y = (v: number) => cy + v * k;
  ctx.save();
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const dot = (x: number, y: number) => { ctx.beginPath(); ctx.arc(X(x), Y(y), 1.9 * k, 0, Math.PI * 2); ctx.fill(); };
  const line = (pts: number[]) => { ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[1])); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(X(pts[i]), Y(pts[i + 1])); ctx.stroke(); };
  const quad = (x0: number, y0: number, qx: number, qy: number, x1: number, y1: number) => { ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.quadraticCurveTo(X(qx), Y(qy), X(x1), Y(y1)); ctx.stroke(); };
  ctx.lineWidth = 2.4 * k;
  const eyes = () => { if (blink) { line([-6, -1, -3, -1]); line([3, -1, 6, -1]); } else { dot(-4.5, -1); dot(4.5, -1); } };
  switch (emotion) {
    case 'laugh': eyes(); ctx.beginPath(); ctx.moveTo(X(-6), Y(3)); ctx.quadraticCurveTo(X(0), Y(12), X(6), Y(3)); ctx.closePath(); ctx.fill(); break;
    case 'sad': eyes(); quad(-5, 8, 0, 3, 5, 8); line([-8, -5, -3, -7]); line([8, -5, 3, -7]); break;
    case 'angry': eyes(); quad(-5, 8, 0, 4, 5, 8); line([-8, -8, -2, -4]); line([8, -8, 2, -4]); break;
    case 'shock': eyes(); ctx.beginPath(); ctx.ellipse(X(0), Y(6), 2.6 * k, 3.4 * k, 0, 0, Math.PI * 2); ctx.stroke(); line([-8, -8, -3, -9]); line([8, -8, 3, -9]); break;
    case 'think': eyes(); line([-3, 6, 3, 6]); quad(2, -7, 5, -10, 8, -7); break;
    case 'scared': eyes(); ctx.beginPath(); ctx.moveTo(X(-5), Y(6)); for (let i = 1; i <= 6; i++) ctx.lineTo(X(-5 + i * 1.66), Y(6 + (i % 2 ? -1.6 : 0))); ctx.stroke(); line([-8, -5, -3, -8]); line([8, -5, 3, -8]); break;
    case 'bored': line([-7, -1, -2, -1]); line([2, -1, 7, -1]); line([-4, 6, 4, 6]); break;
    case 'love': {
      const heart = (x: number) => { ctx.beginPath(); ctx.moveTo(X(x), Y(1)); ctx.bezierCurveTo(X(x - 4), Y(-2), X(x - 2), Y(-5), X(x), Y(-3)); ctx.bezierCurveTo(X(x + 2), Y(-5), X(x + 4), Y(-2), X(x), Y(1)); ctx.fill(); };
      heart(-4.5); heart(4.5); quad(-4, 5, 0, 9, 4, 5); break;
    }
    case 'neutral': eyes(); line([-4, 6, 4, 6]); break;
    default: eyes(); quad(-5, 4, 0, 9, 5, 4);
  }
  if (mouthOpen > 0.05) { ctx.beginPath(); ctx.ellipse(X(0), Y(6), 3 * k, (1 + mouthOpen * 3) * k, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** يرسم شخصية كاملة. groundY: خط الأرض، scale: حجم الشخصية بالبكسل لكل وحدة. */
export function drawCharacter(ctx: CanvasRenderingContext2D, ch: Character, st: CharState, theme: Theme, cx: number, groundY: number, scale: number) {
  const kid = ch.look === 'kid';
  const elder = ch.look === 'elder';
  const s = scale * (kid ? 0.68 : 1);
  const f = ch.facing;
  const sk = st.skel;
  const tx = (p: Pt): Pt => [cx + p[0] * f * s, groundY - 120 * s + (p[1] + st.bob) * s + (elder ? 0 : 0)];
  const lw = 9.5 * s;
  const ink = theme.ink;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = lw;

  // ظل خفيف على الأرض
  ctx.save(); ctx.globalAlpha = theme.id === 'night' ? 0.25 : 0.08; ctx.fillStyle = theme.id === 'night' ? '#000' : ink;
  ctx.beginPath(); ctx.ellipse(cx, groundY + 4 * s, 58 * s * (1 - Math.min(0.5, -st.bob / 160)), 9 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  let head = sk.head, neck = sk.neck;
  if (elder) { head = [head[0] + 16, head[1] + 8]; neck = [neck[0] + 12, neck[1] + 6]; }
  const H = tx(head), N = tx(neck), Hip = tx(sk.hip);
  const r = HEAD_R * s;

  // إكسسوارات ورا الجسم
  if (ch.look === 'hijab') {
    ctx.save(); ctx.fillStyle = theme.accent; ctx.lineWidth = lw * 0.5;
    ctx.beginPath(); ctx.moveTo(H[0] - r * 1.35, H[1] + r * 0.2); ctx.quadraticCurveTo(H[0] - r * 1.4, H[1] - r * 1.45, H[0], H[1] - r * 1.45);
    ctx.quadraticCurveTo(H[0] + r * 1.4, H[1] - r * 1.45, H[0] + r * 1.35, H[1] + r * 0.2); ctx.lineTo(H[0] + r * 1.6, H[1] + r * 1.9);
    ctx.quadraticCurveTo(H[0], H[1] + r * 2.4, H[0] - r * 1.6, H[1] + r * 1.9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (ch.look === 'ponytail') {
    ctx.save(); ctx.lineWidth = lw * 1.1; ctx.beginPath(); ctx.moveTo(H[0] - f * r * 0.7, H[1] - r * 0.7);
    ctx.quadraticCurveTo(H[0] - f * r * 2.1, H[1] - r * 0.4, H[0] - f * r * 1.7, H[1] + r * 1.3); ctx.stroke(); ctx.restore();
  }

  const seg = (a: Pt, b: Pt, c: Pt) => { const A = tx(a), B = tx(b), C = tx(c); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.stroke(); };
  // الرجلين والجسم والإيدين
  seg(sk.hip, sk.kL, sk.fL); seg(sk.hip, sk.kR, sk.fR);
  ctx.beginPath(); ctx.moveTo(N[0], N[1]); ctx.lineTo(Hip[0], Hip[1]); ctx.stroke();
  const shoulder: Pt = [neck[0] * 0.8 + sk.hip[0] * 0.2, neck[1] + 34];
  seg(shoulder, sk.eL, sk.hL); seg(shoulder, sk.eR, sk.hR);

  if (ch.look === 'tie') {
    ctx.save(); ctx.fillStyle = theme.accent; ctx.lineWidth = lw * 0.4; const S0 = tx([neck[0], neck[1] + 8]);
    ctx.beginPath(); ctx.moveTo(S0[0], S0[1]); ctx.lineTo(S0[0] - 9 * s, S0[1] + 12 * s); ctx.lineTo(S0[0], S0[1] + 56 * s); ctx.lineTo(S0[0] + 9 * s, S0[1] + 12 * s); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (elder) {
    const hand = tx(sk.hR); ctx.save(); ctx.lineWidth = lw * 0.7;
    ctx.beginPath(); ctx.moveTo(hand[0], hand[1]); ctx.lineTo(hand[0] + f * 6 * s, groundY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hand[0] - f * 10 * s, hand[1] - 6 * s); ctx.quadraticCurveTo(hand[0], hand[1] - 16 * s, hand[0] + f * 4 * s, hand[1]); ctx.stroke(); ctx.restore();
  }

  // الراس
  ctx.fillStyle = theme.head; ctx.beginPath(); ctx.arc(H[0], H[1], r, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = lw * 0.85; ctx.stroke();
  ctx.save(); ctx.translate(H[0] + f * r * 0.12, H[1]);
  drawFace(ctx, ch.emotion, 0, 0, r * 0.95, ink, st.mouthOpen, st.blink);
  ctx.restore();

  // إكسسوارات قدام
  ctx.lineWidth = lw * 0.5;
  if (ch.look === 'cap') {
    ctx.save(); ctx.fillStyle = theme.accent; ctx.beginPath(); ctx.moveTo(H[0] - r * 1.05, H[1] - r * 0.25);
    ctx.quadraticCurveTo(H[0], H[1] - r * 1.75, H[0] + r * 1.05, H[1] - r * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(H[0] + f * r * 0.8, H[1] - r * 0.35); ctx.lineTo(H[0] + f * r * 1.9, H[1] - r * 0.15); ctx.lineWidth = lw * 0.7; ctx.stroke(); ctx.restore();
  }
  if (ch.look === 'glasses') {
    ctx.save(); ctx.lineWidth = lw * 0.32; const gy = H[1] - r * 0.12, gx = H[0] + f * r * 0.12, w = r * 0.62, h = r * 0.44;
    ctx.strokeRect(gx - r * 0.75, gy - h / 2, w, h); ctx.strokeRect(gx + r * 0.13, gy - h / 2, w, h);
    ctx.beginPath(); ctx.moveTo(gx - r * 0.13, gy); ctx.lineTo(gx + r * 0.13, gy); ctx.stroke(); ctx.restore();
  }
  if (ch.look === 'beard') {
    ctx.save(); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(H[0] - r * 0.95, H[1] + r * 0.15);
    ctx.quadraticCurveTo(H[0] - r * 0.8, H[1] + r * 1.45, H[0], H[1] + r * 1.4); ctx.quadraticCurveTo(H[0] + r * 0.8, H[1] + r * 1.45, H[0] + r * 0.95, H[1] + r * 0.15);
    ctx.quadraticCurveTo(H[0], H[1] + r * 0.75, H[0] - r * 0.95, H[1] + r * 0.15); ctx.fill(); ctx.restore();
  }
  if (ch.look === 'chef') {
    ctx.save(); ctx.fillStyle = theme.head; ctx.beginPath(); ctx.moveTo(H[0] - r * 0.95, H[1] - r * 0.6);
    ctx.bezierCurveTo(H[0] - r * 1.6, H[1] - r * 1.8, H[0] - r * 0.4, H[1] - r * 2.4, H[0], H[1] - r * 1.8);
    ctx.bezierCurveTo(H[0] + r * 0.4, H[1] - r * 2.4, H[0] + r * 1.6, H[1] - r * 1.8, H[0] + r * 0.95, H[1] - r * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  if (elder) {
    ctx.save(); ctx.lineWidth = lw * 0.35; ctx.beginPath(); ctx.moveTo(H[0] - r * 0.5, H[1] - r * 0.95); ctx.quadraticCurveTo(H[0] - r * 0.2, H[1] - r * 1.25, H[0] + r * 0.1, H[1] - r * 0.98); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
  return { hand: tx(sk.hR), handL: tx(sk.hL), head: H, headR: r };
}
