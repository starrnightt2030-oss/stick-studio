import { useEffect, useState } from 'react';
import { CheckCircle2, Download, FolderOpen, Loader2, X } from 'lucide-react';
import type { Project } from '@/engine/schema';
import { buildTimeline } from '@/engine/timeline';
import type { ExportProgress } from '@/shared/ipc';
import { Button } from '../components/ui/button';
import { Dialog } from '../components/ui/dialog';
import { Segmented } from '../components/ui/fields';
import { api, isDesktop } from '../lib/api';
import { fmt } from '../lib/utils';

const STAGES: { id: ExportProgress['stage']; label: string }[] = [
  { id: 'voice', label: 'التعليق الصوتي' }, { id: 'sound', label: 'المؤثرات والموسيقى' }, { id: 'frames', label: 'رسم الفيديو' }, { id: 'done', label: 'خلصنا' },
];

export function ExportDialog({ open, onOpenChange, project }: { open: boolean; onOpenChange: (v: boolean) => void; project: Project }) {
  const [quality, setQuality] = useState<'1' | '0.6667'>('1');
  const [prog, setProg] = useState<ExportProgress | null>(null);
  const [result, setResult] = useState<{ file: string; srt: string } | null>(null);
  const [err, setErr] = useState('');
  const running = !!prog && !result && !err;
  useEffect(() => api.onExportProgress(setProg), []);
  const total = buildTimeline(project).total;

  const start = async () => {
    const safe = project.title.replace(/[\\/:*?"<>|]/g, '').trim() || 'video';
    const out = await api.pickSavePath(`${safe}.mp4`); if (!out) return;
    setErr(''); setResult(null); setProg({ stage: 'voice' });
    try { setResult(await api.exportVideo(project, out, { scale: parseFloat(quality) })); }
    catch (e) { setErr((e as Error).message?.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') || 'حصلت مشكلة'); }
  };
  const close = (v: boolean) => { if (running) return; onOpenChange(v); if (!v) { setProg(null); setResult(null); setErr(''); } };
  const idx = prog ? STAGES.findIndex((s) => s.id === prog.stage) : -1;
  const pct = prog?.stage === 'frames' && prog.total ? Math.round(((prog.done ?? 0) / prog.total) * 100) : result ? 100 : 0;

  return (
    <Dialog open={open} onOpenChange={close} title="تصدير الفيديو" description={`${project.ratio} · ${project.scenes.length} مشهد · حوالي ${fmt(total)}`}
      footer={result ? <><Button variant="primary" onClick={() => api.showItem(result.file)}><FolderOpen />افتح المجلد</Button><Button variant="ghost" onClick={() => close(false)}>تمام</Button></>
        : running ? <Button variant="danger" onClick={() => api.cancelExport()}><X />إلغاء</Button>
        : <Button variant="primary" size="lg" disabled={!isDesktop} onClick={start}><Download />صدّر MP4</Button>}>
      {!prog ? (
        <div className="space-y-4">
          <div className="text-sm">الجودة</div>
          <Segmented className="w-full" value={quality} onChange={setQuality} options={[{ value: '1', label: project.ratio === '16:9' ? 'Full HD 1080p' : '1080×1920' }, { value: '0.6667', label: 'أسرع 720p' }]} />
          <ul className="space-y-1.5 text-xs text-muted">
            <li>• فيديو MP4 (H.264 + AAC) يشتغل على يوتيوب وتيك توك وإنستجرام.</li>
            <li>• ملف ترجمة SRT جنب الفيديو.</li>
            <li>• كله بيتعمل على جهازك ومجاني.</li>
          </ul>
          {!isDesktop && <p className="rounded-lg bg-brand-soft px-3 py-2 text-xs text-brand">التصدير شغال في تطبيق الكمبيوتر بس.</p>}
        </div>
      ) : (
        <div className="space-y-4">
          {STAGES.map((s, i) => (
            <div key={s.id} className="flex items-center gap-3 text-sm">
              {i < idx || result ? <CheckCircle2 className="size-5 text-eng-chart" /> : i === idx && !err ? <Loader2 className="size-5 animate-spin text-brand" /> : <span className="size-5 rounded-full border border-line2" />}
              <span className={i <= idx ? 'text-fg' : 'text-dim'}>{s.label}</span>
              {s.id === 'frames' && prog.stage === 'frames' && <span className="mr-auto font-mono text-xs text-dim">{prog.done ?? 0}/{prog.total ?? 0}</span>}
              {s.id === 'voice' && prog.stage === 'voice' && prog.total ? <span className="mr-auto font-mono text-xs text-dim">{prog.done}/{prog.total}</span> : null}
            </div>
          ))}
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} /></div>
          {result && <p className="truncate text-xs text-eng-chart" dir="ltr">{result.file}</p>}
          {err && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{err}</p>}
        </div>
      )}
    </Dialog>
  );
}
