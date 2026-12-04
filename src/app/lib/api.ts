import type { StudioAPI, StoredProject, ProjectMeta } from '@/shared/ipc';

declare global { interface Window { studio?: StudioAPI } }

/** نسخة للمتصفح (للتجربة من غير Electron): بتحفظ في localStorage ومفيهاش تصدير. */
const KEY = 'stick-studio:projects';
const read = (): Record<string, StoredProject> => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const write = (v: Record<string, StoredProject>) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* مساحة خلصت */ } };
const unsupported = () => Promise.reject(new Error('الخاصية دي شغالة في تطبيق الكمبيوتر بس.'));

function pickInBrowser(accept: string) {
  return new Promise<{ path: string; name: string; data: ArrayBuffer } | null>((res) => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
    i.onchange = async () => { const f = i.files?.[0]; if (!f) return res(null); res({ path: URL.createObjectURL(f), name: f.name, data: await f.arrayBuffer() }); };
    i.click();
  });
}

const browserApi: StudioAPI = {
  platform: 'web',
  async listProjects() {
    return Object.values(read()).sort((a, b) => b.updatedAt - a.updatedAt).map((p): ProjectMeta => ({ id: p.id, title: p.project.title, ratio: p.project.ratio, scenes: p.project.scenes.length, updatedAt: p.updatedAt, thumb: p.thumb }));
  },
  async getProject(id) { return read()[id] ?? null; },
  async saveProject(p) { const all = read(); all[p.id] = p; write(all); },
  async deleteProject(id) { const all = read(); delete all[id]; write(all); },
  async saveAsset(_id, name, data) {
    const blob = new Blob([data]);
    if (blob.size > 1.5e6) return URL.createObjectURL(blob);
    return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace('application/octet-stream', /\.png$/i.test(name) ? 'image/png' : 'image/jpeg')); r.readAsDataURL(blob); });
  },
  pickFile: (kind) => pickInBrowser({ audio: 'audio/*', image: 'image/*', zip: '.zip', json: '.json,application/json' }[kind]),
  pickSavePath: unsupported,
  async voices() { return [{ id: 'ar-EG-SalmaNeural', name: 'سلمى', accent: 'مصري', gender: 'female' }]; },
  synthesize: unsupported,
  async probe() { return 0; },
  exportVideo: unsupported,
  async cancelExport() {},
  onExportProgress: () => () => {},
  async showItem() {},
  async openExternal(url) { window.open(url, '_blank'); },
};

export const api: StudioAPI = window.studio ?? browserApi;
export const isDesktop = !!window.studio;
