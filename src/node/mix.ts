import type { AudioMap, Project } from '../engine/schema';
import { AUDIO_LEAD, buildTimeline, estimateSpeech } from '../engine/timeline';
import { probeDuration, run } from './ffmpeg';

/**
 * وضع "ملف صوت من برّه": ملف واحد للتعليق كله.
 * لحد ما نضيف التحليل بـ Whisper، بنقسّمه على المشاهد بنسبة طول الكلام في كل مشهد.
 */
export function audioMapFromSingleFile(project: Project, file: string): { map: AudioMap; offsets: Record<string, number> } {
  const total = probeDuration(file);
  const weights = project.scenes.map((s) => Math.max(0.2, estimateSpeech(s.narration)));
  const sum = weights.reduce((a, b) => a + b, 0);
  const map: AudioMap = {};
  const offsets: Record<string, number> = {};
  let acc = 0;
  project.scenes.forEach((s, i) => {
    const d = (weights[i] / sum) * total;
    map[s.id] = { duration: d, words: [] };
    offsets[s.id] = acc;
    acc += d;
  });
  return { map, offsets };
}

export interface MixInput { project: Project; audio: AudioMap; sfx: Record<string, string>; musicFile?: string; singleNarration?: string; out: string }

/** يجمع التعليق والمؤثرات والموسيقى في ملف صوت واحد مظبوط على التايم لاين. */
export async function mixAudio({ project, audio, sfx, musicFile, singleNarration, out }: MixInput): Promise<string> {
  const tl = buildTimeline(project, audio);
  const total = tl.total;
  const inputs: string[] = [];
  const filters: string[] = [];
  const labels: string[] = [];
  const add = (file: string, at: number, vol: number, extra = '') => {
    const i = inputs.length / 2;
    inputs.push('-i', file);
    const ms = Math.max(0, Math.round(at * 1000));
    filters.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,${extra}adelay=${ms}|${ms},volume=${vol}[a${i}]`);
    labels.push(`[a${i}]`);
  };
  if (singleNarration) {
    add(singleNarration, tl.scenes[0] ? AUDIO_LEAD : 0, 1);
  } else {
    for (const ts of tl.scenes) {
      const a = audio[ts.scene.id];
      if (a?.file) add(a.file, ts.start + AUDIO_LEAD, 1);
    }
  }
  for (const ts of tl.scenes) for (const s of ts.scene.sfx) if (sfx[s.kind]) add(sfx[s.kind], ts.start + s.at, 0.55);
  if (musicFile) {
    const i = inputs.length / 2;
    inputs.push('-stream_loop', '-1', '-i', musicFile);
    filters.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:${total.toFixed(2)},volume=${project.music.volume},afade=t=out:st=${Math.max(0, total - 2).toFixed(2)}:d=2[a${i}]`);
    labels.push(`[a${i}]`);
  }
  if (!labels.length) {
    await run(['-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo`, '-t', total.toFixed(2), out]);
    return out;
  }
  filters.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,apad=whole_dur=${total.toFixed(2)},atrim=0:${total.toFixed(2)},alimiter=limit=0.95[out]`);
  await run([...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-ac', '2', '-ar', '44100', out]);
  return out;
}
