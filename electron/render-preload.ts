import { contextBridge, ipcRenderer } from 'electron';

// نافذة الرندر المخفية: كل فريم بيروح للعملية الرئيسية اللي بتبعته لـ FFmpeg.
contextBridge.exposeInMainWorld('renderBridge', {
  pushFrame: (buf: ArrayBuffer) => ipcRenderer.invoke('render:frame', buf),
});
