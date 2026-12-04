import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, shell } from 'electron';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AudioMap, Project } from '../src/engine/schema';
import { parseProject } from '../src/engine/schema';
import type { ProjectMeta, StoredProject } from '../src/shared/ipc';
import { imageMap } from '../src/shared/ipc';
import { probeDuration } from '../src/node/ffmpeg';
import { exportProject } from '../src/node/pipeline';
import { ARABIC_VOICES, synthesizeProject } from '../src/node/tts';

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const DIST = join(__dirname, '..', 'dist');

protocol.registerSchemesAsPrivileged([{ scheme: 'studio-file', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const data = () => app.getPath('userData');
const projectsDir = () => join(data(), 'projects');
const cacheDir = () => join(data(), 'cache');
const safeId = (id: string) => { if (!/^[\w-]+$/.test(id)) throw new Error('bad id'); return id; };
const inside = (p: string, root: string) => { const r = resolve(p); return r === root || r.startsWith(root + sep); };

let main: BrowserWindow | null = null;

function createWindow() {
  main = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 680, backgroundColor: '#09090B', show: false,
    title: 'ستوديو ستيك', autoHideMenuBar: true,
    icon: join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  main.once('ready-to-show', () => main?.show());
  main.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  main.webContents.on('will-navigate', (e) => e.preventDefault());
  if (DEV_URL) main.loadURL(DEV_URL); else main.loadFile(join(DIST, 'index.html'));
}

// ===== المشاريع =====
ipcMain.handle('projects:list', (): ProjectMeta[] => {
  const dir = projectsDir(); if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => {
    try {
      const s = JSON.parse(readFileSync(join(dir, f), 'utf8')) as StoredProject;
      return [{ id: s.id, title: s.project.title, ratio: s.project.ratio, scenes: s.project.scenes.length, updatedAt: s.updatedAt, thumb: s.thumb }];
    } catch { return []; }
  }).sort((a, b) => b.updatedAt - a.updatedAt);
});
ipcMain.handle('projects:get', (_e, id: string) => {
  const f = join(projectsDir(), safeId(id) + '.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
});
ipcMain.handle('projects:save', (_e, s: StoredProject) => {
  mkdirSync(projectsDir(), { recursive: true });
  writeFileSync(join(projectsDir(), safeId(s.id) + '.json'), JSON.stringify(s));
});
ipcMain.handle('projects:delete', (_e, id: string) => {
  rmSync(join(projectsDir(), safeId(id) + '.json'), { force: true });
  rmSync(join(projectsDir(), safeId(id)), { recursive: true, force: true });
});
ipcMain.handle('assets:save', (_e, id: string, name: string, buf: ArrayBuffer) => {
  const dir = join(projectsDir(), safeId(id), 'assets');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${Date.now().toString(36)}-${basename(name).replace(/[^\w.\-؀-ۿ]/g, '_')}`);
  writeFileSync(file, Buffer.from(buf));
  return file;
});

// ===== الملفات =====
const FILTERS = {
  audio: [{ name: 'صوت', extensions: ['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac'] }],
  image: [{ name: 'صور', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
  zip: [{ name: 'ملف مضغوط', extensions: ['zip'] }],
  json: [{ name: 'JSON', extensions: ['json'] }],
};
ipcMain.handle('dialog:open', async (_e, kind: keyof typeof FILTERS) => {
  const r = await dialog.showOpenDialog(main!, { properties: ['openFile'], filters: FILTERS[kind] });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0];
  const b = readFileSync(p);
  return { path: p, name: basename(p), data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
});
ipcMain.handle('dialog:save', async (_e, name: string) => {
  const r = await dialog.showSaveDialog(main!, { defaultPath: join(app.getPath('videos'), name), filters: [{ name: 'فيديو MP4', extensions: ['mp4'] }] });
  return r.canceled ? null : r.filePath;
});
ipcMain.handle('media:probe', (_e, f: string) => { try { return probeDuration(f); } catch { return 0; } });
ipcMain.handle('shell:show', (_e, p: string) => shell.showItemInFolder(p));
ipcMain.handle('shell:open', (_e, u: string) => { if (/^https:\/\//.test(u)) return shell.openExternal(u); });

// ===== الصوت =====
ipcMain.handle('tts:voices', () => ARABIC_VOICES);
const friendly = (e: unknown) => {
  const msg = (e as Error)?.message || String(e);
  return new Error(/ENOTFOUND|ECONN|ETIMEDOUT|WebSocket|socket|network/i.test(msg) ? 'توليد الصوت محتاج نت. اتأكد من الاتصال، أو اختار "ملف صوت من برّه".' : msg);
};
ipcMain.handle('tts:synthesize', async (_e, p: Project) => {
  try { return await synthesizeProject(parseProject(p), join(cacheDir(), 'tts-cache')); } catch (e) { throw friendly(e); }
});

// ===== التصدير =====
let job: { win: BrowserWindow; write?: (b: Buffer) => Promise<void>; cancelled: boolean } | null = null;

ipcMain.handle('render:frame', async (_e, buf: ArrayBuffer) => {
  if (!job || job.cancelled) throw new Error('اتلغى');
  await job.write!(Buffer.from(buf));
});
ipcMain.handle('export:cancel', () => { if (job) { job.cancelled = true; job.win.destroy(); } });

ipcMain.handle('export:start', async (_e, raw: Project, outFile: string, opts: { scale?: number } = {}) => {
  if (job) throw new Error('فيه تصدير شغال بالفعل');
  const project = parseProject(raw);
  const send = (p: unknown) => main?.webContents.send('export:progress', p);
  const win = new BrowserWindow({
    show: false, width: 400, height: 300,
    webPreferences: { preload: join(__dirname, 'render-preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false, offscreen: false },
  });
  job = { win, cancelled: false };
  try {
    if (DEV_URL) await win.loadURL(DEV_URL + '/render.html'); else await win.loadFile(join(DIST, 'render.html'));
    for (let i = 0; i < 200 && win.webContents.getTitle() !== 'ready'; i++) await new Promise((r) => setTimeout(r, 50));
    const result = await exportProject({
      project, outFile, workDir: cacheDir(),
      onStage: (stage, info) => send({ stage, ...info }),
      renderFrames: async (audio: AudioMap, write) => {
        job!.write = write;
        const args = JSON.stringify([project, audio, imageMap(project), opts.scale ?? 1]);
        await win.webContents.executeJavaScript(`window.studioRender.init(...${args})`);
        await win.webContents.executeJavaScript('window.studioRender.run({})');
      },
    });
    return { file: result.file, srt: result.srt, duration: result.duration };
  } catch (e) {
    if (job?.cancelled) throw new Error('التصدير اتلغى');
    throw friendly(e);
  } finally {
    if (!win.isDestroyed()) win.destroy();
    job = null;
  }
});

// ===== التشغيل =====
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (main) { if (main.isMinimized()) main.restore(); main.focus(); } });
  app.whenReady().then(() => {
    if (!DEV_URL) Menu.setApplicationMenu(null);
    // ملفات المستخدم (صور/صوت) بتتعرض من مجلد بيانات التطبيق بس
    protocol.handle('studio-file', (req) => {
      const p = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, ''));
      if (!inside(p, resolve(data()))) return new Response('forbidden', { status: 403 });
      return net.fetch(pathToFileURL(p).toString(), { headers: req.headers });
    });
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
