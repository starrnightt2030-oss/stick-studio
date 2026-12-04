import { contextBridge, ipcRenderer } from 'electron';
import type { ExportProgress, StudioAPI } from '../src/shared/ipc';

const api: StudioAPI = {
  platform: process.platform,
  listProjects: () => ipcRenderer.invoke('projects:list'),
  getProject: (id) => ipcRenderer.invoke('projects:get', id),
  saveProject: (p) => ipcRenderer.invoke('projects:save', p),
  deleteProject: (id) => ipcRenderer.invoke('projects:delete', id),
  saveAsset: (id, name, data) => ipcRenderer.invoke('assets:save', id, name, data),
  pickFile: (kind) => ipcRenderer.invoke('dialog:open', kind),
  pickSavePath: (name) => ipcRenderer.invoke('dialog:save', name),
  voices: () => ipcRenderer.invoke('tts:voices'),
  synthesize: (p) => ipcRenderer.invoke('tts:synthesize', p),
  probe: (f) => ipcRenderer.invoke('media:probe', f),
  exportVideo: (p, out, o) => ipcRenderer.invoke('export:start', p, out, o),
  cancelExport: () => ipcRenderer.invoke('export:cancel'),
  onExportProgress: (cb) => {
    const h = (_: unknown, p: ExportProgress) => cb(p);
    ipcRenderer.on('export:progress', h);
    return () => { ipcRenderer.removeListener('export:progress', h); };
  },
  showItem: (p) => ipcRenderer.invoke('shell:show', p),
  openExternal: (u) => ipcRenderer.invoke('shell:open', u),
};

contextBridge.exposeInMainWorld('studio', api);
