import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
// eslint-disable-next-line @typescript-eslint/no-var-requires
import ffmpegStatic from 'ffmpeg-static';

/** مسار FFmpeg: من متغير بيئة، أو النسخة المتضمّنة في التطبيق، أو اللي على الجهاز. */
export function ffmpegPath(): string {
  if (process.env.FFMPEG && existsSync(process.env.FFMPEG)) return process.env.FFMPEG;
  const bundled = (ffmpegStatic as unknown as string | null)?.replace('app.asar', 'app.asar.unpacked');
  if (bundled && existsSync(bundled)) return bundled;
  return 'ffmpeg';
}

export function run(args: string[], opts: { cwd?: string } = {}): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd: opts.cwd, windowsHide: true });
    let stderr = '';
    p.stderr.on('data', (d) => (stderr += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve({ code: 0, stderr }) : reject(new Error(`ffmpeg failed (${code}): ${stderr.slice(-800)}`))));
  });
}

/** مدة ملف صوت/فيديو بالثواني. */
export function probeDuration(file: string): number {
  const r = spawnSync(ffmpegPath(), ['-hide_banner', '-i', file], { encoding: 'utf8', windowsHide: true });
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr || '');
  if (!m) throw new Error('تعذّر قراءة مدة الملف: ' + file);
  return +m[1] * 3600 + +m[2] * 60 + parseFloat(m[3]);
}
