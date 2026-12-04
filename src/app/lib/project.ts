import JSZip from 'jszip';
import { normalizeProject } from '@/engine/prompt';
import { parseProject, type Project, type Scene } from '@/engine/schema';
import type { StoredProject } from '@/shared/ipc';
import { api } from './api';
import { uid } from './utils';

export function newStored(project: Project): StoredProject {
  return { id: uid('p'), project, updatedAt: Date.now() };
}

export function blankProject(ratio: '16:9' | '9:16' = '16:9'): Project {
  return parseProject({
    title: 'مشروع جديد', ratio, music: { file: 'ambient', volume: 0.1 },
    scenes: [
      { id: 's1', type: 'kinetic', title: 'الافتتاحية', narration: 'اكتب هنا أول جملة في الفيديو.', kinetic: { kicker: 'عنوان صغير', main: 'العنوان الكبير', palette: 'yellow' }, sfx: [{ kind: 'boom', at: 0.3 }] },
      { id: 's2', type: 'stick', title: 'المشهد الأول', narration: 'وهنا الكلام اللي بيشرح الفكرة.', background: 'room', characters: [{ id: 'hero', look: 'cap', pose: 'wave', emotion: 'happy', action: 'talk', x: 0.35 }] },
    ],
  });
}

export function newScene(type: Scene['type'], n: number): Scene {
  const base = { id: uid('s'), type, title: `مشهد ${n}`, narration: '', background: 'none', camera: { zoomFrom: 1, zoomTo: 1.04 }, characters: [], props: [], sfx: [] } as Scene;
  if (type === 'stick') base.characters = [{ id: 'hero', look: 'cap', pose: 'stand', emotion: 'happy', action: 'talk', x: 0.35, scale: 1, facing: 1 }];
  if (type === 'whiteboard') base.whiteboard = { title: 'العنوان', layout: 'flow', items: [{ icon: 'target', label: 'البداية' }, { icon: 'bulb', label: 'الفكرة' }, { icon: 'trophy', label: 'النتيجة' }] };
  if (type === 'kinetic') base.kinetic = { main: 'كلمة كبيرة', palette: 'coral' };
  if (type === 'chart') base.chart = { title: 'الأرقام', kind: 'bar', unit: '%', items: [{ label: 'قبل', value: 25 }, { label: 'بعد', value: 80 }], highlight: 1 };
  return base;
}

const num = (name: string) => { const m = /(\d+)/.exec(name); return m ? parseInt(m[1], 10) : 1e9; };

export interface ZipResult { kind: 'project'; stored: StoredProject; notes: string[] }
export interface ZipScript { kind: 'script'; script: string; notes: string[] }

/**
 * ملف مضغوط فيه:
 *  storyboard.json (أو أي .json) — ستوري بورد جاهز، أو script.txt — سكريبت يتقسم بالبرومبت
 *  صور: 1.png 2.jpg ... (أو s1.png) — كل صورة لمشهد بالترتيب
 *  صوت: voice.mp3 أو أي ملف صوت — التعليق كله في ملف واحد
 */
export async function importZip(data: ArrayBuffer): Promise<ZipResult | ZipScript> {
  const zip = await JSZip.loadAsync(data);
  const files = Object.values(zip.files).filter((f) => !f.dir && !/(^|\/)(__MACOSX|\.)/.test(f.name));
  const notes: string[] = [];
  const json = files.find((f) => /\.json$/i.test(f.name));
  const text = files.find((f) => /\.(txt|md)$/i.test(f.name));
  const images = files.filter((f) => /\.(png|jpe?g|webp)$/i.test(f.name)).sort((a, b) => num(a.name) - num(b.name) || a.name.localeCompare(b.name));
  const voice = files.find((f) => /\.(mp3|wav|m4a|ogg|aac)$/i.test(f.name));

  if (!json) {
    if (!text) throw new Error('الملف المضغوط مفيهوش storyboard.json ولا script.txt');
    return { kind: 'script', script: await text.async('string'), notes: ['لقيت سكريبت. هنقسّمه على مشاهد بالبرومبت.'] };
  }
  const project = normalizeProject(JSON.parse(await json.async('string')));
  const stored = newStored(project);
  for (let i = 0; i < images.length && i < project.scenes.length; i++) {
    const f = images[i];
    const byId = project.scenes.find((s) => f.name.replace(/\.\w+$/, '').endsWith(s.id));
    const target = byId ?? project.scenes[i];
    target.image = await api.saveAsset(stored.id, f.name.split('/').pop()!, await f.async('arraybuffer'));
  }
  if (images.length) notes.push(`ركّبت ${Math.min(images.length, project.scenes.length)} صورة على المشاهد.`);
  if (voice) {
    project.voice = { ...project.voice, mode: 'file', file: await api.saveAsset(stored.id, voice.name.split('/').pop()!, await voice.async('arraybuffer')) };
    notes.push('لقيت ملف صوت، وهيتقسم على المشاهد.');
  }
  return { kind: 'project', stored, notes };
}
