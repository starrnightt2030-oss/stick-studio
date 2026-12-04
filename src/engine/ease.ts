export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const easeOutBack = (t: number, s = 1.70158) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
/** ارتداد خفيف يستخدم في "الكلمة بتنزل بقوة". */
export const slam = (t: number) => {
  t = clamp(t);
  if (t < 0.55) return easeOut(t / 0.55) * 1.06;
  return 1.06 - 0.06 * easeOut((t - 0.55) / 0.45);
};
/** تقدّم مرحلة بتبدأ عند `start` وتطول `dur`. */
export const phase = (t: number, start: number, dur: number) => clamp((t - start) / Math.max(dur, 1e-6));
/** ضوضاء ناعمة ثابتة (نفس الرقم لنفس المدخل) عشان الحركة تبقى طبيعية ومتكررة في كل رندر. */
export const wobble = (t: number, seed = 0) => Math.sin(t * 1.7 + seed * 3.1) * 0.5 + Math.sin(t * 2.9 + seed * 1.3) * 0.3;
