/**
 * رندر من سطر الأوامر (للتطوير والاختبار) باستخدام Chromium عن طريق Playwright.
 * npm run build:web && npm run render -- examples/procrastination.json out/video.mp4 [--scale 0.5] [--no-voice] [--stills 1,5,9]
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { parseProject } from '../src/engine/schema';
import { exportProject } from '../src/node/pipeline';

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const opt = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const [inFile, outFile = 'out/video.mp4'] = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && ['--scale', '--stills', '--to'].includes(args[i - 1])));

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

async function main() {
  const dist = resolve('dist');
  if (!existsSync(join(dist, 'render.html'))) throw new Error('شغّل npm run build:web الأول');
  const server = createServer((req, res) => {
    const p = join(dist, decodeURIComponent((req.url || '/').split('?')[0]));
    if (!p.startsWith(dist) || !existsSync(p)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
    res.end(readFileSync(p));
  }).listen(0);
  const port = (server.address() as { port: number }).port;
  const raw = JSON.parse(readFileSync(inFile, 'utf8'));
  if (flag('--no-voice')) raw.voice = { ...(raw.voice || {}), mode: 'none' };
  const project = parseProject(raw);
  const scale = parseFloat(opt('--scale') || '1');

  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/render.html`);
  await page.waitForFunction(() => document.title === 'ready');

  const stills = opt('--stills');
  if (stills) {
    await page.evaluate(([p, s]: [unknown, number]) => window.studioRender.init(p, {}, {}, s), [project, scale]);
    mkdirSync(outFile, { recursive: true });
    for (const t of stills.split(',').map(Number)) {
      const url: string = await page.evaluate((tt: number) => window.studioRender.still(tt), t);
      writeFileSync(join(outFile, `still-${t}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
    console.log('stills ->', outFile);
    await browser.close(); server.close();
    return;
  }

  let push: ((b: Buffer) => Promise<void>) | null = null;
  await page.exposeFunction('__pushFrame', async (b64: string) => { await push!(Buffer.from(b64, 'base64')); });
  const t0 = Date.now();
  const result = await exportProject({
    project, outFile, workDir: resolve('.cache'),
    onStage: (s, i) => process.stdout.write(`\r${s} ${i?.done ?? ''}/${i?.total ?? ''} ${i?.message ?? ''}          `),
    renderFrames: async (audio, write) => {
      push = write;
      await page.evaluate(([p, a, s]: [unknown, unknown, number]) => window.studioRender.init(p, a as never, {}, s), [project, audio, scale]);
      await page.evaluate((to?: number) => window.studioRender.run({ to }), opt('--to') ? parseFloat(opt('--to')!) : undefined);
    },
  });
  console.log(`\n✓ ${result.file} · ${result.duration.toFixed(1)}s · ${result.frames} frames · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await browser.close(); server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
