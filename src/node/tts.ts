import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import type { AudioMap, Project, SceneAudio, WordTiming } from '../engine/schema';
import { probeDuration } from './ffmpeg';

/** أصوات عربي مجانية من Edge. */
export const ARABIC_VOICES = [
  { id: 'ar-EG-SalmaNeural', name: 'سلمى', accent: 'مصري', gender: 'female' },
  { id: 'ar-EG-ShakirNeural', name: 'شاكر', accent: 'مصري', gender: 'male' },
  { id: 'ar-SA-ZariyahNeural', name: 'زارية', accent: 'سعودي', gender: 'female' },
  { id: 'ar-SA-HamedNeural', name: 'حامد', accent: 'سعودي', gender: 'male' },
  { id: 'ar-AE-FatimaNeural', name: 'فاطمة', accent: 'إماراتي', gender: 'female' },
  { id: 'ar-AE-HamdanNeural', name: 'حمدان', accent: 'إماراتي', gender: 'male' },
  { id: 'ar-JO-SanaNeural', name: 'سناء', accent: 'أردني', gender: 'female' },
  { id: 'ar-LB-RamiNeural', name: 'رامي', accent: 'لبناني', gender: 'male' },
] as const;

interface MetaItem { Type: string; Data: { Offset: number; Duration: number; text?: { Text: string } } }

function parseWords(metaFile: string | null): WordTiming[] {
  if (!metaFile || !existsSync(metaFile)) return [];
  const json = JSON.parse(readFileSync(metaFile, 'utf8')) as { Metadata: MetaItem[] };
  return json.Metadata.filter((m) => m.Type === 'WordBoundary' && m.Data.text?.Text)
    .map((m) => ({ text: m.Data.text!.Text, start: m.Data.Offset / 1e7, end: (m.Data.Offset + m.Data.Duration) / 1e7 }))
    .filter((w) => !/^[\s.,،؟?!…:]+$/.test(w.text));
}

/** يولّد التعليق الصوتي لكل مشهد (مع كاش، فالمشاهد اللي متغيرتش مش بتتولّد تاني). */
export async function synthesizeProject(project: Project, cacheDir: string, onProgress?: (done: number, total: number) => void): Promise<AudioMap> {
  mkdirSync(cacheDir, { recursive: true });
  const { voiceId, rate } = project.voice;
  const out: AudioMap = {};
  const todo = project.scenes.filter((s) => s.narration.trim());
  let tts: MsEdgeTTS | null = null;
  let done = 0;
  for (const scene of todo) {
    const key = createHash('sha1').update(`${voiceId}|${rate}|${scene.narration}`).digest('hex').slice(0, 16);
    const dir = join(cacheDir, key);
    const audioFile = join(dir, 'audio.mp3');
    const wordsFile = join(dir, 'words.json');
    if (!existsSync(audioFile) || !existsSync(wordsFile)) {
      if (!tts) {
        tts = new MsEdgeTTS();
        await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
      }
      const tmp = dir + '.tmp';
      rmSync(tmp, { recursive: true, force: true });
      mkdirSync(tmp, { recursive: true });
      const { audioFilePath, metadataFilePath } = await tts.toFile(tmp, scene.narration, { rate });
      const words = parseWords(metadataFilePath);
      renameSync(audioFilePath, join(tmp, 'audio.mp3'));
      writeFileSync(join(tmp, 'words.json'), JSON.stringify(words));
      rmSync(dir, { recursive: true, force: true });
      renameSync(tmp, dir);
    }
    const words = JSON.parse(readFileSync(wordsFile, 'utf8')) as WordTiming[];
    const entry: SceneAudio = { file: audioFile, duration: probeDuration(audioFile), words };
    out[scene.id] = entry;
    onProgress?.(++done, todo.length);
  }
  tts?.close();
  return out;
}
