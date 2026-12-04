import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { run } from './ffmpeg';

/**
 * مؤثرات صوتية أصلية بتتولّد بـ FFmpeg على الجهاز (من غير ملفات بحقوق ملكية).
 */
const RECIPES: Record<string, string> = {
  pop: "aevalsrc='0.6*sin(2*PI*(500+900*t)*t)*exp(-28*t)':s=44100:d=0.18",
  click: "aevalsrc='0.7*sin(2*PI*1800*t)*exp(-90*t)':s=44100:d=0.06",
  ding: "aevalsrc='0.35*(sin(2*PI*1320*t)+0.5*sin(2*PI*2640*t))*exp(-5*t)':s=44100:d=1.1",
  tick: "aevalsrc='0.5*sin(2*PI*2400*t)*exp(-140*t)':s=44100:d=0.05",
  notify: "aevalsrc='0.3*sin(2*PI*(if(lt(t,0.12),988,1319))*t)*exp(-6*mod(t,0.12))':s=44100:d=0.4",
  boom: "aevalsrc='0.9*sin(2*PI*(60-30*t)*t)*exp(-4*t)':s=44100:d=0.9",
  whoosh: "anoisesrc=d=0.5:c=pink:a=0.5,highpass=f=600,lowpass=f=3500,afade=t=in:d=0.25,afade=t=out:st=0.25:d=0.25",
  swoosh: "anoisesrc=d=0.35:c=white:a=0.35,bandpass=f=2200:w=1800,afade=t=in:d=0.12,afade=t=out:st=0.12:d=0.23",
};
export const SFX_KINDS = Object.keys(RECIPES);

export async function ensureSfx(dir: string): Promise<Record<string, string>> {
  mkdirSync(dir, { recursive: true });
  const out: Record<string, string> = {};
  for (const [k, recipe] of Object.entries(RECIPES)) {
    const f = join(dir, `${k}.wav`);
    if (!existsSync(f)) await run(['-f', 'lavfi', '-i', recipe, '-ac', '1', f]);
    out[k] = f;
  }
  return out;
}

/** موسيقى خلفية هادية بتتولّد محليًا (pad ناعم بأربع نغمات بتتغير). */
export async function ensureAmbientMusic(dir: string, seconds: number): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const dur = Math.ceil(seconds + 2);
  const f = join(dir, `ambient-${dur}.wav`);
  if (existsSync(f)) return f;
  const chord = (a: number, b: number, c: number) => `(sin(2*PI*${a}*t)+0.7*sin(2*PI*${b}*t)+0.5*sin(2*PI*${c}*t))`;
  const seq = `if(lt(mod(t,16),4),${chord(220, 277.18, 329.63)},if(lt(mod(t,16),8),${chord(196, 246.94, 293.66)},if(lt(mod(t,16),12),${chord(174.61, 220, 261.63)},${chord(196, 246.94, 329.63)})))`;
  const expr = `0.09*${seq}*(0.75+0.25*sin(2*PI*0.25*t))`;
  await run(['-f', 'lavfi', '-i', `aevalsrc='${expr}':s=44100:d=${dur}`, '-af', `lowpass=f=1400,afade=t=in:d=2,afade=t=out:st=${dur - 2}:d=2`, '-ac', '2', f]);
  return f;
}
