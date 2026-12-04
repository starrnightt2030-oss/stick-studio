import { useEffect, useState } from 'react';
import { Copy, FileAudio, Loader2, Mic, Music2, Upload, Wand2 } from 'lucide-react';
import type { AudioMap, Project } from '@/engine/schema';
import type { StoredProject, Voice } from '@/shared/ipc';
import { Button } from '../components/ui/button';
import { Dialog } from '../components/ui/dialog';
import { Field, Segmented, Slider, Switch } from '../components/ui/fields';
import { toast } from '../components/Toast';
import { api, isDesktop } from '../lib/api';
import { cn } from '../lib/utils';

interface Props { open: boolean; onOpenChange: (v: boolean) => void; stored: StoredProject; change: (fn: (s: StoredProject) => void) => void }

export function VoiceDialog({ open, onOpenChange, stored, change }: Props) {
  const p = stored.project;
  const [voices, setVoices] = useState<Voice[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.voices().then(setVoices); }, []);
  const setP = (fn: (p: Project) => void) => change((s) => { fn(s.project); });
  const rate = parseInt(p.voice.rate) || 0;

  const synth = async () => {
    setBusy(true);
    try { const audio: AudioMap = await api.synthesize(p); change((s) => { s.audio = audio; }); toast('الصوت اتولّد. شغّل المعاينة واسمع.'); }
    catch (e) { toast(((e as Error).message || 'اتأكد إن النت شغال').replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), 'err'); }
    finally { setBusy(false); }
  };
  const fullText = p.scenes.map((s) => s.narration.trim()).filter(Boolean).join('\n\n');
  const upload = async (kind: 'voice' | 'music') => {
    const f = await api.pickFile('audio'); if (!f) return;
    const path = await api.saveAsset(stored.id, f.name, f.data);
    let dur = await api.probe(path);
    if (!dur) dur = await new Promise<number>((res) => { const a = new Audio(path); a.onloadedmetadata = () => res(a.duration); a.onerror = () => res(0); });
    change((s) => {
      if (kind === 'voice') { s.project.voice.mode = 'file'; s.project.voice.file = path; s.voiceDuration = dur; }
      else s.project.music.file = path;
    });
    toast(kind === 'voice' ? `اترفع الصوت (${dur.toFixed(0)} ثانية) واتقسم على ${p.scenes.length} مشهد` : 'الموسيقى اترفعت');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="w-[min(720px,94vw)]" title="الصوت والموسيقى" description="اختار تعليق صوتي مجاني جاهز، أو ولّده برّه وارفعه.">
      <div className="space-y-6">
        <Segmented className="w-full" value={p.voice.mode} onChange={(v) => setP((x) => { x.voice.mode = v; })}
          options={[{ value: 'edge', label: <span className="flex items-center justify-center gap-1.5"><Mic className="size-3.5" />صوت مجاني جاهز</span> }, { value: 'file', label: <span className="flex items-center justify-center gap-1.5"><FileAudio className="size-3.5" />ملف صوت من برّه</span> }, { value: 'none', label: 'من غير تعليق' }]} />

        {p.voice.mode === 'edge' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {voices.map((v) => (
                <button key={v.id} onClick={() => setP((x) => { x.voice.voiceId = v.id; })} className={cn('rounded-xl border p-3 text-right transition', p.voice.voiceId === v.id ? 'border-brand bg-brand-soft' : 'border-line2 bg-card hover:border-white/25')}>
                  <div className="text-sm font-semibold">{v.name}</div>
                  <div className="text-[11px] text-dim">{v.accent} · {v.gender === 'female' ? 'صوت ست' : 'صوت راجل'}</div>
                </button>
              ))}
            </div>
            <Field label="سرعة الكلام" hint={`${rate > 0 ? '+' : ''}${rate}%`}><Slider min={-30} max={30} step={5} value={rate} onChange={(v) => setP((x) => { x.voice.rate = `${v >= 0 ? '+' : ''}${v}%`; })} /></Field>
            <Button variant="outline" disabled={busy || !isDesktop} onClick={synth}>{busy ? <Loader2 className="animate-spin" /> : <Wand2 />}{busy ? 'بيتولّد…' : stored.audio ? 'ولّد تاني للمعاينة' : 'ولّد الصوت للمعاينة'}</Button>
            <p className="text-xs text-dim">الأصوات دي مجانية من Microsoft Edge ومحتاجة نت وقت التوليد بس. لو ماولّدتش للمعاينة، هيتولّد تلقائي وقت التصدير.</p>
          </div>
        )}

        {p.voice.mode === 'file' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-line bg-card p-4">
              <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">1. انسخ نص التعليق كله</span><Button size="sm" onClick={() => { navigator.clipboard.writeText(fullText); toast('اتنسخ النص'); }}><Copy />انسخ</Button></div>
              <p className="max-h-28 overflow-y-auto whitespace-pre-wrap text-xs leading-6 text-muted">{fullText || 'لسه مفيش كلام في المشاهد.'}</p>
              <p className="mt-2 text-[11px] text-dim">ولّده في أي موقع أو سجّله بصوتك، بنفس الترتيب.</p>
            </div>
            <div className="rounded-xl border border-line bg-card p-4">
              <div className="flex items-center justify-between"><span className="text-sm font-semibold">2. ارفع ملف الصوت</span><Button size="sm" variant="primary" onClick={() => upload('voice')}><Upload />ارفع</Button></div>
              {p.voice.file && <p className="mt-2 truncate text-xs text-eng-chart" dir="ltr">✓ {p.voice.file.split(/[\\/]/).pop()} · {stored.voiceDuration?.toFixed(1) ?? '?'}s</p>}
              <p className="mt-2 text-[11px] text-dim">التطبيق بيقسّم الملف على المشاهد حسب طول الكلام في كل مشهد.</p>
            </div>
          </div>
        )}

        <div className="space-y-3 border-t border-line pt-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold"><Music2 className="size-4 text-dim" />موسيقى خلفية</span>
            <Switch checked={!!p.music.file} onChange={(v) => setP((x) => { x.music.file = v ? 'ambient' : undefined; })} />
          </div>
          {p.music.file && (
            <div className="flex items-center gap-3">
              <span className="w-40 truncate text-xs text-muted">{p.music.file === 'ambient' ? 'موسيقى هادية (مدمجة)' : p.music.file.split(/[\\/]/).pop()}</span>
              <Slider min={0} max={0.5} step={0.01} value={p.music.volume} onChange={(v) => setP((x) => { x.music.volume = v; })} />
              <Button size="sm" variant="ghost" onClick={() => upload('music')}>ملف تاني</Button>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">ترجمة على الفيديو</span>
            <Switch checked={p.captions.enabled} onChange={(v) => setP((x) => { x.captions.enabled = v; })} />
          </div>
        </div>
      </div>
    </Dialog>
  );
}
