import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, FileArchive, FileJson, FilePlus2, Lightbulb, MoreHorizontal, ScrollText, Sparkles, Trash2 } from 'lucide-react';
import * as DM from '@radix-ui/react-dropdown-menu';
import type { PromptOptions } from '@/engine/prompt';
import { extractJson, normalizeProject } from '@/engine/prompt';
import type { Project } from '@/engine/schema';
import type { ProjectMeta, StoredProject } from '@/shared/ipc';
import example from '../../../examples/procrastination.json';
import { Button } from '../components/ui/button';
import { Field, Segmented, Select, Textarea } from '../components/ui/fields';
import { toast } from '../components/Toast';
import { PromptBridge } from '../dialogs/PromptBridge';
import { api } from '../lib/api';
import { TYPE_META } from '../lib/labels';
import { blankProject, importZip, newStored } from '../lib/project';
import { cn } from '../lib/utils';

type Source = 'topic' | 'script' | 'zip' | 'json';
const DIALECTS = ['بالعامية المصرية', 'بالفصحى البسيطة', 'باللهجة الخليجية', 'باللهجة الشامية'];
const IDEAS = ['ليه بنأجّل الحاجات المهمة؟', '5 عادات بتسرق وقتك', 'إزاي تبدأ مشروع بـ 0 جنيه', 'سر الناس اللي بتصحى بدري', 'الفرق بين الذكي والشاطر'];

export function Home({ open }: { open: (s: StoredProject) => void }) {
  const [source, setSource] = useState<Source>('topic');
  const [text, setText] = useState('');
  const [ratio, setRatio] = useState<'16:9' | '9:16'>('16:9');
  const [minutes, setMinutes] = useState('1');
  const [dialect, setDialect] = useState(DIALECTS[0]);
  const [types, setTypes] = useState<PromptOptions['types']>(['stick', 'whiteboard', 'kinetic', 'chart']);
  const [bridge, setBridge] = useState(false);
  const [recent, setRecent] = useState<ProjectMeta[]>([]);
  useEffect(() => { api.listProjects().then(setRecent); }, []);

  const create = async (p: Project, notes: string[] = []) => {
    const s = newStored(p); await api.saveProject(s); setBridge(false);
    toast(`اتعمل ${p.scenes.length} مشهد${notes.length ? '. ' + notes.join(' ') : ''}`); open(s);
  };
  const go = async () => {
    if (source === 'zip') {
      const f = await api.pickFile('zip'); if (!f) return;
      try {
        const r = await importZip(f.data);
        if (r.kind === 'script') { setText(r.script); setSource('script'); toast(r.notes[0]); setBridge(true); }
        else { await api.saveProject(r.stored); toast(r.notes.join(' ') || 'اتفتح المشروع'); open(r.stored); }
      } catch (e) { toast((e as Error).message, 'err'); }
      return;
    }
    if (source === 'json') {
      try { await create(normalizeProject(extractJson(text), { ratio })); } catch (e) { toast((e as Error).message, 'err'); }
      return;
    }
    if (!text.trim()) return toast(source === 'topic' ? 'اكتب الموضوع الأول' : 'الصق السكريبت الأول', 'err');
    setBridge(true);
  };
  const remove = async (id: string) => { await api.deleteProject(id); setRecent((r) => r.filter((x) => x.id !== id)); };

  const SOURCES = [
    { id: 'topic', label: 'موضوع', icon: Lightbulb },
    { id: 'script', label: 'سكريبت جاهز', icon: ScrollText },
    { id: 'zip', label: 'ملف مضغوط', icon: FileArchive },
    { id: 'json', label: 'ستوري بورد JSON', icon: FileJson },
  ] as const;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-8 py-10">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand-soft px-3 py-1 text-xs text-brand"><Sparkles className="size-3.5" />مجاني بالكامل · بيشتغل على جهازك</div>
          <h1 className="font-display text-4xl font-bold leading-tight">عايز تعمل فيديو عن إيه النهارده؟</h1>
          <p className="mt-2 text-muted">اكتب فكرة أو الصق سكريبت، وإحنا نحوّله لستوري بورد ومشاهد ستيك مان وفيديو جاهز للنشر.</p>
        </motion.div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-line2 bg-panel shadow-[0_30px_80px_-40px_#F5A52440]">
          <div className="flex gap-1 border-b border-line p-2">
            {SOURCES.map((s) => (
              <button key={s.id} onClick={() => setSource(s.id)} className={cn('flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition', source === s.id ? 'bg-raised text-fg' : 'text-dim hover:text-muted')}>
                <s.icon className={cn('size-4', source === s.id && 'text-brand')} />{s.label}
              </button>
            ))}
          </div>
          <div className="p-5">
            {source === 'zip' ? (
              <div className="rounded-xl border border-dashed border-line2 p-6 text-sm text-muted">
                <p className="mb-2 font-semibold text-fg">جهّز ملف ZIP فيه:</p>
                <ul className="space-y-1 text-xs leading-6">
                  <li>• <code className="text-brand">storyboard.json</code> ستوري بورد جاهز، أو <code className="text-brand">script.txt</code> سكريبت يتقسم لمشاهد</li>
                  <li>• صور المشاهد بالترتيب: <code className="text-brand">1.png</code>، <code className="text-brand">2.jpg</code>، …</li>
                  <li>• (اختياري) ملف التعليق الصوتي: <code className="text-brand">voice.mp3</code></li>
                </ul>
              </div>
            ) : (
              <>
                <Textarea rows={source === 'topic' ? 3 : 7} value={text} onChange={(e) => setText(e.target.value)} dir={source === 'json' ? 'ltr' : 'rtl'}
                  className={cn('border-0 bg-transparent px-0 text-lg focus:ring-0', source === 'json' && 'font-mono text-xs')}
                  placeholder={source === 'topic' ? 'مثلًا: ليه بنأجّل الحاجات المهمة، وإزاي نبطّل؟' : source === 'script' ? 'الصق السكريبت هنا. هنقسّمه على مشاهد من غير ما نغيّر كلامك.' : 'الصق JSON الستوري بورد هنا'} />
                {source === 'topic' && !text && (
                  <div className="mt-2 flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} onClick={() => setText(i)} className="rounded-full border border-line2 px-3 py-1 text-xs text-muted hover:border-brand/50 hover:text-fg">{i}</button>)}</div>
                )}
              </>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-4 border-t border-line bg-card/50 px-5 py-4">
            <Field label="المقاس"><Segmented value={ratio} onChange={setRatio} options={[{ value: '16:9', label: 'يوتيوب 16:9' }, { value: '9:16', label: 'ريلز وتيك توك 9:16' }]} /></Field>
            {source === 'topic' && <Field label="المدة"><Select className="w-28" value={minutes} onChange={setMinutes} options={[{ value: '0.5', label: '30 ثانية' }, { value: '1', label: 'دقيقة' }, { value: '2', label: 'دقيقتين' }, { value: '3', label: '3 دقايق' }, { value: '5', label: '5 دقايق' }]} /></Field>}
            {source === 'topic' && <Field label="اللهجة"><Select className="w-44" value={dialect} onChange={setDialect} options={DIALECTS} /></Field>}
            {(source === 'topic' || source === 'script') && (
              <Field label="أنواع المشاهد">
                <div className="flex gap-1">
                  {(Object.keys(TYPE_META) as (keyof typeof TYPE_META)[]).map((t) => {
                    const on = types.includes(t);
                    return <button key={t} onClick={() => setTypes((x) => on ? (x.length > 1 ? x.filter((y) => y !== t) : x) : [...x, t])} className="rounded-lg border px-2.5 py-1.5 text-xs transition"
                      style={on ? { borderColor: TYPE_META[t].color + '88', color: TYPE_META[t].color, background: TYPE_META[t].color + '14' } : { borderColor: '#2A2A32', color: '#71717A' }}>{TYPE_META[t].label}</button>;
                  })}
                </div>
              </Field>
            )}
            <Button variant="primary" size="lg" className="mr-auto" onClick={go}><Sparkles />{source === 'zip' ? 'اختار الملف' : source === 'json' ? 'افتح الستوري بورد' : 'اعمل الستوري بورد'}</Button>
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <Button variant="outline" onClick={() => create(blankProject(ratio))}><FilePlus2 />مشروع فاضي</Button>
          <Button variant="ghost" onClick={() => create(normalizeProject(example))}>جرّب مثال جاهز</Button>
        </div>

        {recent.length > 0 && (
          <div className="mt-12">
            <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold"><Clock className="size-4 text-dim" />آخر المشاريع</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {recent.map((r) => (
                <div key={r.id} className="group relative overflow-hidden rounded-xl border border-line bg-card transition hover:border-line2 hover:shadow-xl">
                  <button className="block w-full text-right" onClick={async () => { const s = await api.getProject(r.id); if (s) open(s); }}>
                    <div className="aspect-video bg-raised">{r.thumb && <img src={r.thumb} className="size-full object-cover" />}</div>
                    <div className="p-3"><div className="truncate text-sm font-semibold">{r.title}</div><div className="mt-0.5 text-[11px] text-dim">{r.scenes} مشهد · {r.ratio} · {new Date(r.updatedAt).toLocaleDateString('ar-EG')}</div></div>
                  </button>
                  <DM.Root dir="rtl">
                    <DM.Trigger className="absolute left-2 top-2 rounded-md bg-black/60 p-1 opacity-0 transition group-hover:opacity-100"><MoreHorizontal className="size-4" /></DM.Trigger>
                    <DM.Portal><DM.Content className="z-50 min-w-32 rounded-lg border border-line2 bg-raised p-1 text-sm shadow-xl">
                      <DM.Item onSelect={() => remove(r.id)} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-red-300 outline-none data-[highlighted]:bg-red-500/10"><Trash2 className="size-4" />امسح</DM.Item>
                    </DM.Content></DM.Portal>
                  </DM.Root>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <PromptBridge open={bridge} onOpenChange={setBridge} onProject={(p) => create(p)}
        options={{ source: source === 'script' ? 'script' : 'topic', text, ratio, minutes: parseFloat(minutes), types, dialect: source === 'topic' ? dialect : 'بنفس لهجة السكريبت' }} />
    </div>
  );
}
