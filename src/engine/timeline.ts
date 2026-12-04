import type { AudioMap, Project, Scene, WordTiming } from './schema';

export const AUDIO_LEAD = 0.25; // ثانية قبل ما الكلام يبدأ في كل مشهد
const AUDIO_TAIL = 0.45;

export interface TimedScene { scene: Scene; index: number; start: number; end: number; duration: number }
export interface Caption { start: number; end: number; text: string }

/** تقدير مدة الكلام العربي لو مفيش صوت لسه (حوالي 2.4 كلمة في الثانية). */
export function estimateSpeech(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words === 0 ? 0 : words / 2.4 + 0.3;
}

export function sceneDuration(scene: Scene, audio?: AudioMap): number {
  const a = audio?.[scene.id];
  const speech = a ? a.duration : estimateSpeech(scene.narration);
  const needed = speech > 0 ? AUDIO_LEAD + speech + AUDIO_TAIL : 0;
  return Math.max(scene.duration ?? 0, needed, 2.5);
}

export function buildTimeline(project: Project, audio?: AudioMap): { scenes: TimedScene[]; total: number } {
  let t = 0;
  const scenes = project.scenes.map((scene, index) => {
    const duration = sceneDuration(scene, audio);
    const item = { scene, index, start: t, end: t + duration, duration };
    t += duration;
    return item;
  });
  return { scenes, total: t };
}

export function sceneAt(timeline: { scenes: TimedScene[] }, t: number): TimedScene {
  const list = timeline.scenes;
  for (const s of list) if (t < s.end) return s;
  return list[list.length - 1];
}

function estimateWords(text: string, duration: number): WordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const weights = words.map((w) => w.length + 2);
  const sum = weights.reduce((a, b) => a + b, 0);
  let t = 0;
  return words.map((w, i) => {
    const d = (weights[i] / sum) * duration;
    const item = { text: w, start: t, end: t + d };
    t += d;
    return item;
  });
}

/** يقسّم الكلام لجمل قصيرة مقروءة، على حسب المعنى وعلامات الترقيم. */
export function groupCaptions(words: WordTiming[], maxWords = 6, maxChars = 34): Caption[] {
  const out: Caption[] = [];
  let cur: WordTiming[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({ start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.text).join(' ') });
    cur = [];
  };
  for (const w of words) {
    const len = cur.map((x) => x.text).join(' ').length + w.text.length + 1;
    if (cur.length >= maxWords || len > maxChars) flush();
    cur.push(w);
    if (/[.!?؟،,…:]$/.test(w.text)) flush();
  }
  flush();
  // ثبات أقل مدة للقراءة
  for (let i = 0; i < out.length; i++) {
    const next = out[i + 1]?.start ?? Infinity;
    out[i].end = Math.min(Math.max(out[i].end, out[i].start + 0.9), next);
  }
  return out;
}

export function buildCaptions(project: Project, audio?: AudioMap): Caption[] {
  const { scenes } = buildTimeline(project, audio);
  const all: Caption[] = [];
  for (const ts of scenes) {
    const a = audio?.[ts.scene.id];
    const speechDur = a ? a.duration : estimateSpeech(ts.scene.narration);
    const words = a?.words?.length ? a.words : estimateWords(ts.scene.narration, Math.max(0.5, speechDur - 0.2));
    const base = ts.start + AUDIO_LEAD;
    for (const c of groupCaptions(words)) all.push({ start: base + c.start, end: base + c.end, text: c.text });
  }
  return all;
}

export function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export function toSrt(captions: Caption[]): string {
  const ts = (t: number) => {
    const ms = Math.round(t * 1000);
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), r = ms % 1000;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
  };
  return captions.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}

/** يقسّم ملف تعليق واحد على المشاهد بنسبة طول الكلام في كل مشهد. */
export function splitSingleFile(project: Project, fileDuration: number): { map: AudioMap; offsets: Record<string, number> } {
  const weights = project.scenes.map((s) => Math.max(0.2, estimateSpeech(s.narration)));
  const sum = weights.reduce((a, b) => a + b, 0);
  const map: AudioMap = {};
  const offsets: Record<string, number> = {};
  let acc = 0;
  project.scenes.forEach((s, i) => {
    const d = (weights[i] / sum) * fileDuration;
    map[s.id] = { duration: d, words: [] };
    offsets[s.id] = acc;
    acc += d;
  });
  return { map, offsets };
}
