import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { AudioMap, Project } from '../engine/schema';
import { buildCaptions, buildTimeline, toSrt } from '../engine/timeline';
import { ffmpegPath } from './ffmpeg';
import { synthesizeProject } from './tts';
import { audioMapFromSingleFile, mixAudio } from './mix';
import { ensureAmbientMusic, ensureSfx } from './sfx';

export type Stage = 'voice' | 'sound' | 'frames' | 'done';
export interface ExportOptions {
  project: Project;
  outFile: string;
  workDir: string;
  /** يرسم كل الفريمات ويبعتها لـ write بالترتيب. */
  renderFrames: (audio: AudioMap, write: (jpeg: Buffer) => Promise<void>) => Promise<void>;
  onStage?: (stage: Stage, info?: { done?: number; total?: number; message?: string }) => void;
  /** لو موجود، بيتستخدم بدل توليد الصوت (مثلًا الصوت اتولّد قبل كده للمعاينة). */
  audio?: AudioMap;
}

export async function prepareAudio(project: Project, workDir: string, onProgress?: (d: number, t: number) => void): Promise<{ audio: AudioMap; single?: string }> {
  if (project.voice.mode === 'edge') return { audio: await synthesizeProject(project, join(workDir, 'tts-cache'), onProgress) };
  if (project.voice.mode === 'file' && project.voice.file) return { audio: audioMapFromSingleFile(project, project.voice.file).map, single: project.voice.file };
  return { audio: {} };
}

export async function exportProject(o: ExportOptions) {
  const { project, outFile, workDir } = o;
  mkdirSync(workDir, { recursive: true });
  mkdirSync(dirname(outFile), { recursive: true });

  o.onStage?.('voice', { message: 'توليد التعليق الصوتي' });
  const prepared = o.audio ? { audio: o.audio, single: project.voice.mode === 'file' ? project.voice.file : undefined } : await prepareAudio(project, workDir, (done, total) => o.onStage?.('voice', { done, total }));
  const audio = prepared.audio;
  const total = buildTimeline(project, audio).total;

  o.onStage?.('sound', { message: 'تجهيز المؤثرات والموسيقى' });
  const sfx = await ensureSfx(join(workDir, 'sfx'));
  let music = project.music.file;
  if (music === 'ambient') music = await ensureAmbientMusic(join(workDir, 'music'), total);
  const audioFile = join(workDir, 'mix.wav');
  await mixAudio({ project, audio, sfx, musicFile: music, singleNarration: prepared.single, out: audioFile });

  o.onStage?.('frames', { done: 0, total: Math.round(total * project.fps) });
  const enc = spawn(ffmpegPath(), [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(project.fps), '-c:v', 'mjpeg', '-i', '-',
    '-i', audioFile,
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outFile,
  ], { windowsHide: true });
  let err = '';
  enc.stderr.on('data', (d) => (err += d));
  const finished = new Promise<void>((res, rej) => {
    enc.on('error', rej);
    enc.on('close', (code) => (code === 0 ? res() : rej(new Error('ffmpeg: ' + err.slice(-600)))));
  });
  let frames = 0;
  const expected = Math.round(total * project.fps);
  const write = (buf: Buffer) => new Promise<void>((res, rej) => {
    frames++;
    if (frames % 15 === 0) o.onStage?.('frames', { done: frames, total: expected });
    if (!enc.stdin.write(buf)) enc.stdin.once('drain', () => res()); else res();
    enc.stdin.once('error', rej);
  });
  try { await o.renderFrames(audio, write); }
  catch (e) { enc.kill('SIGKILL'); await finished.catch(() => {}); throw e; }
  enc.stdin.end();
  await finished;

  const srt = outFile.replace(/\.mp4$/i, '') + '.srt';
  writeFileSync(srt, toSrt(buildCaptions(project, audio)), 'utf8');
  o.onStage?.('done', { message: outFile });
  return { file: outFile, srt, duration: total, frames, audio };
}
