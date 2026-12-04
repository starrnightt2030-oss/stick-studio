import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Copy, Download, GripVertical, LayoutGrid, Mic, MonitorPlay, Plus, Redo2, ShieldCheck, Trash2, Undo2 } from 'lucide-react';
import { drawFrame, prepare } from '@/engine/render';
import type { Scene } from '@/engine/schema';
import { buildTimeline, splitSingleFile } from '@/engine/timeline';
import type { StoredProject } from '@/shared/ipc';
import { Inspector } from '../components/Inspector';
import { Player, type VoiceSource } from '../components/Player';
import { SceneThumb } from '../components/SceneThumb';
import { Timeline } from '../components/Timeline';
import { Button } from '../components/ui/button';
import { Segmented, Select, Textarea } from '../components/ui/fields';
import { ExportDialog } from '../dialogs/Export';
import { SceneTypeDialog } from '../dialogs/SceneType';
import { VoiceDialog } from '../dialogs/Voice';
import { api } from '../lib/api';
import { fonts, useAssets } from '../lib/canvas';
import { opts, THEME_AR, TYPE_META } from '../lib/labels';
import { newScene } from '../lib/project';
import { useHistory } from '../lib/useHistory';
import { cn, uid } from '../lib/utils';

export function Editor({ initial, back }: { initial: StoredProject; back: () => void }) {
  const { state: stored, change, undo, redo, canUndo, canRedo } = useHistory(initial);
  const project = stored.project;
  const [sel, setSel] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<'edit' | 'board'>('edit');
  const [dlg, setDlg] = useState<'' | 'type' | 'voice' | 'export'>('');
  const [safe, setSafe] = useState(false);
  const [saved, setSaved] = useState(true);
  const assets = useAssets(project);
  const scene = project.scenes[Math.min(sel, project.scenes.length - 1)];

  // الصوت: إما ملفات لكل مشهد (Edge) أو ملف واحد بيتقسم
  const voice: VoiceSource = useMemo(() => {
    if (project.voice.mode === 'file' && project.voice.file && stored.voiceDuration) {
      const { map, offsets } = splitSingleFile(project, stored.voiceDuration);
      return { kind: 'single', file: project.voice.file, offsets, map };
    }
    if (project.voice.mode === 'edge' && stored.audio) {
      const map = Object.fromEntries(project.scenes.filter((s) => stored.audio![s.id]).map((s) => [s.id, stored.audio![s.id]]));
      return { kind: 'scenes', map };
    }
    return null;
  }, [project, stored.audio, stored.voiceDuration]);

  // حفظ تلقائي
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; if (stored.thumb) return; }
    setSaved(false);
    const id = setTimeout(async () => {
      await fonts();
      const prep = prepare({ ...project, scenes: [project.scenes[0]] }, undefined, 0.18);
      const c = document.createElement('canvas'); c.width = prep.W; c.height = prep.H;
      drawFrame(c.getContext('2d')!, prep, prep.timeline.total * 0.7, assets, { captions: false });
      await api.saveProject({ ...stored, updatedAt: Date.now(), thumb: c.toDataURL('image/jpeg', 0.7) });
      setSaved(true);
    }, 900);
    return () => clearTimeout(id);
  }, [stored]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateScene = useCallback((fn: (s: Scene) => void) => change((st) => { fn(st.project.scenes[Math.min(sel, st.project.scenes.length - 1)]); }), [change, sel]);
  const seekScene = (i: number) => { setSel(i); const tl = buildTimeline(project, voice?.map); setT(tl.scenes[i].start + Math.min(1.2, tl.scenes[i].duration * 0.5)); };

  // الكيبورد
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') { e.preventDefault(); setPlaying((p) => !p); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) { redo(); } else { undo(); } }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const addScene = (type: Scene['type']) => change((st) => { st.project.scenes.splice(sel + 1, 0, newScene(type, st.project.scenes.length + 1)); });
  const dup = (i: number) => change((st) => { const c = JSON.parse(JSON.stringify(st.project.scenes[i])); c.id = uid('s'); st.project.scenes.splice(i + 1, 0, c); });
  const del = (i: number) => { if (project.scenes.length < 2) return; change((st) => { st.project.scenes.splice(i, 1); }); setSel((s) => Math.max(0, Math.min(s, project.scenes.length - 2))); };
  const drag = useRef<number | null>(null);
  const drop = (to: number) => { const from = drag.current; drag.current = null; if (from == null || from === to) return; change((st) => { const [x] = st.project.scenes.splice(from, 1); st.project.scenes.splice(to, 0, x); }); setSel(to); };

  return (
    <div className="flex h-full flex-col">
      {/* الشريط العلوي */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-panel px-3">
        <Button size="icon" variant="ghost" onClick={back} title="الرئيسية"><ArrowRight /></Button>
        <input value={project.title} onChange={(e) => change((s) => { s.project.title = e.target.value; })} className="w-72 rounded-md bg-transparent px-2 py-1 font-display text-[15px] font-semibold outline-none hover:bg-hover focus:bg-hover" />
        <span className={cn('text-[11px]', saved ? 'text-dim' : 'text-brand')}>{saved ? 'محفوظ' : 'بيتحفظ…'}</span>
        <div className="mx-2 h-5 w-px bg-line2" />
        <Button size="icon" variant="ghost" disabled={!canUndo} onClick={undo} title="تراجع (Ctrl+Z)"><Undo2 /></Button>
        <Button size="icon" variant="ghost" disabled={!canRedo} onClick={redo} title="إعادة (Ctrl+Y)"><Redo2 /></Button>
        <div className="flex-1" />
        <Segmented value={view} onChange={setView} options={[{ value: 'edit', label: <span className="flex items-center gap-1.5"><MonitorPlay className="size-3.5" />تحرير</span> }, { value: 'board', label: <span className="flex items-center gap-1.5"><LayoutGrid className="size-3.5" />ستوري بورد</span> }]} />
        <Select className="w-28" value={project.theme} onChange={(v) => change((s) => { s.project.theme = v; })} options={opts(['classic', 'warm', 'night'], THEME_AR) as never} />
        <Select className="w-24" value={project.ratio} onChange={(v) => change((s) => { s.project.ratio = v; })} options={['16:9', '9:16'] as never} />
        <Button variant="secondary" onClick={() => setDlg('voice')}><Mic />الصوت</Button>
        <Button variant="primary" onClick={() => { setPlaying(false); setDlg('export'); }}><Download />تصدير</Button>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* المشاهد */}
        <aside className="flex w-60 shrink-0 flex-col border-l border-line bg-panel">
          <div className="flex items-center justify-between px-3 py-2.5 text-xs text-muted"><span>المشاهد · {project.scenes.length}</span><Button size="sm" variant="ghost" onClick={() => setDlg('type')}><Plus />مشهد</Button></div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-3">
            {project.scenes.map((s, i) => {
              const m = TYPE_META[s.type];
              return (
                <div key={s.id} draggable onDragStart={() => (drag.current = i)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(i)} onClick={() => seekScene(i)}
                  className={cn('group cursor-pointer rounded-lg border p-1.5 transition', i === sel ? 'border-brand/70 bg-brand-soft/40' : 'border-transparent hover:bg-hover')}>
                  <div className="relative">
                    <SceneThumb project={project} scene={s} assets={assets} />
                    <span className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-[10px] font-semibold" style={{ color: m.color }}>{i + 1}</span>
                    <div className="absolute left-1 top-1 hidden gap-0.5 group-hover:flex">
                      <button title="تكرار" onClick={(e) => { e.stopPropagation(); dup(i); }} className="rounded bg-black/70 p-1 hover:text-brand"><Copy className="size-3" /></button>
                      <button title="مسح" onClick={(e) => { e.stopPropagation(); del(i); }} className="rounded bg-black/70 p-1 hover:text-red-400"><Trash2 className="size-3" /></button>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 px-0.5 text-xs">
                    <GripVertical className="size-3 cursor-grab text-dim" />
                    <span className="size-1.5 shrink-0 rounded-full" style={{ background: m.color }} />
                    <span className="truncate">{s.title || m.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* الوسط */}
        <main className="flex min-w-0 flex-1 flex-col bg-bg">
          {view === 'edit' ? (
            <>
              <Player className="min-h-0 flex-1" project={project} assets={assets} voice={voice} t={t} onTime={setT} playing={playing} onPlaying={setPlaying} safeArea={safe} />
              <div className="shrink-0 border-t border-line bg-panel">
                <div className="flex items-center justify-between px-3 pt-2 text-[11px] text-dim">
                  <span>التايم لاين</span>
                  <button onClick={() => setSafe((v) => !v)} className={cn('flex items-center gap-1', safe && 'text-sky-400')}><ShieldCheck className="size-3.5" />المنطقة الآمنة</button>
                </div>
                <Timeline project={project} audio={voice?.map} t={t} onSeek={(x) => { setT(x); setPlaying(false); }} selected={sel} onSelect={setSel} />
              </div>
            </>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              <div className={cn('grid gap-4', project.ratio === '16:9' ? 'grid-cols-[repeat(auto-fill,minmax(300px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(220px,1fr))]')}>
                {project.scenes.map((s, i) => {
                  const m = TYPE_META[s.type];
                  return (
                    <div key={s.id} onClick={() => setSel(i)} className={cn('overflow-hidden rounded-xl border bg-card transition', i === sel ? 'border-brand/70' : 'border-line hover:border-line2')}>
                      <SceneThumb project={project} scene={s} assets={assets} className="rounded-none" />
                      <div className="space-y-2 p-3">
                        <div className="flex items-center gap-2 text-xs"><span className="rounded px-1.5 py-0.5 font-semibold" style={{ color: m.color, background: m.color + '1f' }}>{i + 1} · {m.label}</span><span className="truncate font-semibold">{s.title}</span></div>
                        <Textarea rows={3} value={s.narration} onFocus={() => setSel(i)} onChange={(e) => change((st) => { st.project.scenes[i].narration = e.target.value; })} className="text-xs leading-6" />
                      </div>
                    </div>
                  );
                })}
                <button onClick={() => setDlg('type')} className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line2 text-sm text-dim hover:border-brand/60 hover:text-brand"><Plus />مشهد جديد</button>
              </div>
            </div>
          )}
        </main>

        {/* الخصائص */}
        <aside className="w-80 shrink-0 border-r border-line bg-panel">
          <Inspector key={scene.id} project={project} scene={scene} projectId={stored.id} update={updateScene} />
        </aside>
      </div>

      <SceneTypeDialog open={dlg === 'type'} onOpenChange={(v) => setDlg(v ? 'type' : '')} onPick={addScene} />
      <VoiceDialog open={dlg === 'voice'} onOpenChange={(v) => setDlg(v ? 'voice' : '')} stored={stored} change={change} />
      <ExportDialog open={dlg === 'export'} onOpenChange={(v) => setDlg(v ? 'export' : '')} project={project} />
    </div>
  );
}
