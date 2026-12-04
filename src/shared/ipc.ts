import type { AudioMap, Project } from '../engine/schema';

export interface ProjectMeta { id: string; title: string; ratio: string; scenes: number; updatedAt: number; thumb?: string }
export interface StoredProject { id: string; project: Project; updatedAt: number; audio?: AudioMap; thumb?: string; /** مدة ملف الصوت الخارجي */ voiceDuration?: number }
export interface ExportProgress { stage: 'voice' | 'sound' | 'frames' | 'done' | 'error'; done?: number; total?: number; message?: string }
export interface Voice { id: string; name: string; accent: string; gender: string }

/** الـ API اللي الـ preload بيفتحها للواجهة (window.studio). */
export interface StudioAPI {
  platform: string;
  listProjects(): Promise<ProjectMeta[]>;
  getProject(id: string): Promise<StoredProject | null>;
  saveProject(p: StoredProject): Promise<void>;
  deleteProject(id: string): Promise<void>;
  /** يحفظ ملف (صورة/صوت) جوه مجلد المشروع ويرجع المسار. */
  saveAsset(projectId: string, name: string, data: ArrayBuffer): Promise<string>;
  pickFile(kind: 'audio' | 'image' | 'zip' | 'json'): Promise<{ path: string; name: string; data: ArrayBuffer } | null>;
  pickSavePath(defaultName: string): Promise<string | null>;
  voices(): Promise<Voice[]>;
  synthesize(project: Project): Promise<AudioMap>;
  /** مدة ملف صوت (للتقسيم على المشاهد). */
  probe(file: string): Promise<number>;
  exportVideo(project: Project, outFile: string, opts?: { scale?: number }): Promise<{ file: string; srt: string; duration: number }>;
  cancelExport(): Promise<void>;
  onExportProgress(cb: (p: ExportProgress) => void): () => void;
  showItem(path: string): Promise<void>;
  openExternal(url: string): Promise<void>;
}

/** يحوّل مسار محلي لرابط يقدر المتصفح يعرضه جوه التطبيق. */
export function fileUrl(p: string): string {
  if (/^(data:|blob:|https?:|studio-file:)/.test(p)) return p;
  return 'studio-file://f/' + encodeURIComponent(p);
}

export function imageMap(project: Project): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of project.scenes) if (s.image) out[s.image] = fileUrl(s.image);
  return out;
}
