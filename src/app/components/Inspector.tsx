import { Copy, Image as ImageIcon, Plus, Trash2, X } from 'lucide-react';
import { ACTIONS, BACKGROUNDS, EMOTIONS, LOOKS, POSES, PROPS, SFX, TEXT_ANIMS, TEXT_KINDS, TEXT_POS, type Project, type Scene } from '@/engine/schema';
import { imagePromptFor } from '@/engine/prompt';
import { fileUrl } from '@/shared/ipc';
import { api } from '../lib/api';
import { ACTION_AR, BG_AR, EMOTION_AR, LOOK_AR, opts, PALETTE_AR, POSE_AR, PROP_AR, SFX_AR, TEXT_ANIM_AR, TEXT_KIND_AR, TEXT_POS_AR, TYPE_META } from '../lib/labels';
import { Button } from './ui/button';
import { Field, Input, Segmented, Select, Slider, Switch, Textarea } from './ui/fields';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { toast } from './Toast';

type Upd = (fn: (s: Scene) => void) => void;

const Section = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="space-y-3 border-b border-line px-4 py-4 last:border-0">
    <div className="flex items-center justify-between"><h4 className="text-xs font-semibold text-fg">{title}</h4>{action}</div>
    {children}
  </section>
);

export function Inspector({ project, scene, projectId, update }: { project: Project; scene: Scene; projectId: string; update: Upd }) {
  const m = TYPE_META[scene.type];
  return (
    <Tabs defaultValue="scene" className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 pt-3">
        <span className="size-2 rounded-full" style={{ background: m.color }} />
        <span className="text-xs text-muted">{m.label}</span>
      </div>
      <TabsList>
        <TabsTrigger value="scene">المشهد</TabsTrigger>
        <TabsTrigger value="visual">الرسم</TabsTrigger>
        {scene.type === 'stick' && <TabsTrigger value="text">الكتابة</TabsTrigger>}
        <TabsTrigger value="sound">الصوت</TabsTrigger>
      </TabsList>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <TabsContent value="scene"><SceneTab project={project} scene={scene} projectId={projectId} update={update} /></TabsContent>
        <TabsContent value="visual">
          {scene.type === 'stick' && <StickTab scene={scene} update={update} />}
          {scene.type === 'whiteboard' && <WhiteboardTab scene={scene} update={update} />}
          {scene.type === 'kinetic' && <KineticTab scene={scene} update={update} />}
          {scene.type === 'chart' && <ChartTab scene={scene} update={update} />}
        </TabsContent>
        <TabsContent value="text"><TextTab scene={scene} update={update} /></TabsContent>
        <TabsContent value="sound"><SoundTab scene={scene} update={update} /></TabsContent>
      </div>
    </Tabs>
  );
}

function SceneTab({ project, scene, projectId, update }: { project: Project; scene: Scene; projectId: string; update: Upd }) {
  const pickImage = async () => {
    const f = await api.pickFile('image'); if (!f) return;
    const path = await api.saveAsset(projectId, f.name, f.data);
    update((s) => { s.image = path; });
  };
  return (
    <>
      <Section title="الأساسيات">
        <Field label="اسم المشهد"><Input value={scene.title} onChange={(e) => update((s) => { s.title = e.target.value; })} /></Field>
        <Field label="التعليق الصوتي" hint={`${scene.narration.trim().split(/\s+/).filter(Boolean).length} كلمة`}>
          <Textarea rows={4} value={scene.narration} onChange={(e) => update((s) => { s.narration = e.target.value; })} placeholder="الكلام اللي هيتقال في المشهد ده" />
        </Field>
        <Field label="نوع المشهد">
          <Select value={scene.type} onChange={(v) => update((s) => { s.type = v; ensureTypeData(s); })} options={Object.entries(TYPE_META).map(([value, x]) => ({ value: value as Scene['type'], label: x.label }))} />
        </Field>
        <Field label="المدة" hint={scene.duration ? `${scene.duration} ث` : 'تلقائي حسب الكلام'}>
          <div className="flex items-center gap-3">
            <Switch checked={scene.duration != null} onChange={(v) => update((s) => { s.duration = v ? 6 : undefined; })} />
            {scene.duration != null && <Slider min={1} max={30} step={0.5} value={scene.duration} onChange={(v) => update((s) => { s.duration = v; })} />}
          </div>
        </Field>
      </Section>
      {scene.type === 'stick' && (
        <Section title="الكاميرا">
          <Field label="زووم" hint={`${scene.camera.zoomFrom.toFixed(2)} ← ${scene.camera.zoomTo.toFixed(2)}`}>
            <Segmented value={scene.camera.zoomTo > 1.08 ? 'in' : scene.camera.zoomTo < scene.camera.zoomFrom ? 'out' : 'soft'} onChange={(v) => update((s) => { s.camera = v === 'in' ? { zoomFrom: 1, zoomTo: 1.18 } : v === 'out' ? { zoomFrom: 1.15, zoomTo: 1 } : { zoomFrom: 1, zoomTo: 1.04 }; })}
              options={[{ value: 'soft', label: 'هادي' }, { value: 'in', label: 'زووم إن' }, { value: 'out', label: 'زووم أوت' }]} className="w-full" />
          </Field>
        </Section>
      )}
      <Section title="صورة المشهد" action={scene.image && <Button size="sm" variant="danger" onClick={() => update((s) => { s.image = undefined; })}><X />شيل</Button>}>
        {scene.image ? <img src={fileUrl(scene.image)} className="w-full rounded-lg border border-line" /> : (
          <button onClick={pickImage} className="flex w-full flex-col items-center gap-2 rounded-lg border border-dashed border-line2 py-6 text-xs text-dim hover:border-brand/60 hover:text-brand">
            <ImageIcon className="size-5" />ارفع صورة من ChatGPT أو Gemini
          </button>
        )}
        <Field label="وصف الصورة (بالإنجليزي)">
          <Textarea rows={3} dir="ltr" className="text-left text-xs" value={scene.imagePrompt ?? ''} onChange={(e) => update((s) => { s.imagePrompt = e.target.value || undefined; })} placeholder="stick figure sitting on a couch..." />
        </Field>
        <Button size="sm" variant="outline" className="w-full" onClick={() => { navigator.clipboard.writeText(imagePromptFor(scene, project.ratio, project.theme)); toast('اتنسخ برومبت الصورة. الصقه في ChatGPT أو Gemini'); }}><Copy />انسخ برومبت الصورة</Button>
      </Section>
    </>
  );
}

export function ensureTypeData(s: Scene) {
  if (s.type === 'whiteboard' && !s.whiteboard) s.whiteboard = { title: s.title, layout: 'flow', items: [{ icon: 'target', label: 'البداية' }, { icon: 'bulb', label: 'الفكرة' }, { icon: 'trophy', label: 'النتيجة' }] };
  if (s.type === 'kinetic' && !s.kinetic) s.kinetic = { main: s.title || 'العنوان', palette: 'yellow' };
  if (s.type === 'chart' && !s.chart) s.chart = { title: s.title, kind: 'bar', unit: '%', items: [{ label: 'أ', value: 30 }, { label: 'ب', value: 70 }], highlight: 1 };
  if (s.type === 'stick' && !s.characters.length) s.characters = [{ id: 'hero', look: 'plain', pose: 'stand', emotion: 'happy', action: 'talk', x: 0.35, scale: 1, facing: 1 }];
}

function StickTab({ scene, update }: { scene: Scene; update: Upd }) {
  return (
    <>
      <Section title="الخلفية">
        <div className="grid grid-cols-4 gap-1.5">
          {BACKGROUNDS.map((b) => (
            <button key={b} onClick={() => update((s) => { s.background = b; })} className={`rounded-md border px-1 py-2 text-[11px] ${scene.background === b ? 'border-brand bg-brand-soft text-brand' : 'border-line2 text-muted hover:text-fg'}`}>{BG_AR[b]}</button>
          ))}
        </div>
      </Section>
      <Section title={`الشخصيات (${scene.characters.length}/4)`} action={scene.characters.length < 4 && <Button size="sm" variant="ghost" onClick={() => update((s) => { s.characters.push({ id: `c${Date.now() % 1e5}`, look: 'plain', pose: 'stand', emotion: 'happy', action: 'idle', x: 0.65, scale: 1, facing: -1 }); })}><Plus />شخصية</Button>}>
        {scene.characters.map((c, i) => (
          <div key={i} className="space-y-2.5 rounded-lg border border-line bg-card p-3">
            <div className="flex items-center justify-between">
              <Input value={c.id} onChange={(e) => update((s) => { s.characters[i].id = e.target.value; })} className="h-7 w-28 text-xs" />
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => update((s) => { s.characters[i].facing = s.characters[i].facing === 1 ? -1 : 1; })}>{c.facing === 1 ? 'باصص يمين' : 'باصص شمال'}</Button>
                <Button size="icon" variant="danger" onClick={() => update((s) => { s.characters.splice(i, 1); })}><Trash2 /></Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label="الشكل"><Select value={c.look} onChange={(v) => update((s) => { s.characters[i].look = v; })} options={opts(LOOKS, LOOK_AR) as never} /></Field>
              <Field label="الوقفة"><Select value={c.pose} onChange={(v) => update((s) => { s.characters[i].pose = v; })} options={opts(POSES, POSE_AR) as never} /></Field>
              <Field label="الإحساس"><Select value={c.emotion} onChange={(v) => update((s) => { s.characters[i].emotion = v; })} options={opts(EMOTIONS, EMOTION_AR) as never} /></Field>
              <Field label="الحركة"><Select value={c.action} onChange={(v) => update((s) => { s.characters[i].action = v; })} options={opts(ACTIONS, ACTION_AR) as never} /></Field>
              <Field label="يتحول لـ"><Select value={c.toPose ?? ''} onChange={(v) => update((s) => { s.characters[i].toPose = (v || undefined) as never; })} options={[{ value: '', label: 'من غير' }, ...opts(POSES, POSE_AR)] as never} /></Field>
              <Field label="الحجم" hint={c.scale.toFixed(1)}><Slider min={0.4} max={2} step={0.05} value={c.scale} onChange={(v) => update((s) => { s.characters[i].scale = v; })} /></Field>
            </div>
            <Field label="المكان" hint={`${Math.round(c.x * 100)}%`}><Slider value={1 - c.x} onChange={(v) => update((s) => { s.characters[i].x = Math.round((1 - v) * 100) / 100; })} /></Field>
          </div>
        ))}
      </Section>
      <Section title={`الأدوات (${scene.props.length}/8)`}>
        <div className="grid grid-cols-4 gap-1.5">
          {PROPS.map((k) => (
            <button key={k} disabled={scene.props.length >= 8} onClick={() => update((s) => { s.props.push({ kind: k, x: 0.7, y: 0.45, scale: 1, accent: false, enter: 'pop', at: 0.4 }); })}
              className="truncate rounded-md border border-line2 px-1 py-1.5 text-[10px] text-muted hover:border-brand/60 hover:text-fg disabled:opacity-30">{PROP_AR[k]}</button>
          ))}
        </div>
        {scene.props.map((p, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-line bg-card p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">{PROP_AR[p.kind]}</span>
              <div className="flex items-center gap-2"><span className="text-dim">لون مميز</span><Switch checked={p.accent} onChange={(v) => update((s) => { s.props[i].accent = v; })} /><Button size="icon" variant="danger" onClick={() => update((s) => { s.props.splice(i, 1); })}><Trash2 /></Button></div>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <Field label="أفقي"><Slider value={1 - p.x} onChange={(v) => update((s) => { s.props[i].x = Math.round((1 - v) * 100) / 100; })} /></Field>
              <Field label="رأسي"><Slider value={p.y} onChange={(v) => update((s) => { s.props[i].y = Math.round(v * 100) / 100; })} /></Field>
              <Field label="الحجم"><Slider min={0.2} max={3} step={0.05} value={p.scale} onChange={(v) => update((s) => { s.props[i].scale = v; })} /></Field>
              <Field label="بيظهر بعد" hint={`${p.at.toFixed(1)} ث`}><Slider min={0} max={5} step={0.1} value={p.at} onChange={(v) => update((s) => { s.props[i].at = v; })} /></Field>
            </div>
            <Segmented className="w-full" value={p.enter} onChange={(v) => update((s) => { s.props[i].enter = v; })} options={[{ value: 'pop', label: 'نطّة' }, { value: 'draw', label: 'رسم' }, { value: 'fade', label: 'ناعم' }, { value: 'none', label: 'ثابت' }]} />
          </div>
        ))}
      </Section>
    </>
  );
}

function TextTab({ scene, update }: { scene: Scene; update: Upd }) {
  const t = scene.text;
  if (!t) return <div className="p-4"><Button className="w-full" variant="outline" onClick={() => update((s) => { s.text = { content: s.title || 'كلمة مهمة', kind: 'keyword', anim: 'slam', pos: 'top-right', at: 0.4 }; })}><Plus />ضيف كتابة على الشاشة</Button></div>;
  return (
    <Section title="الكتابة على الشاشة" action={<Button size="sm" variant="danger" onClick={() => update((s) => { s.text = undefined; })}><Trash2 />امسح</Button>}>
      <Field label="الكلام" hint="أقل من 5 كلمات أحسن"><Input value={t.content} onChange={(e) => update((s) => { s.text!.content = e.target.value; })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="النوع"><Select value={t.kind} onChange={(v) => update((s) => { s.text!.kind = v; })} options={opts(TEXT_KINDS, TEXT_KIND_AR) as never} /></Field>
        <Field label="الحركة"><Select value={t.anim} onChange={(v) => update((s) => { s.text!.anim = v; })} options={opts(TEXT_ANIMS, TEXT_ANIM_AR) as never} /></Field>
        <Field label="المكان"><Select value={t.pos} onChange={(v) => update((s) => { s.text!.pos = v; })} options={opts(TEXT_POS, TEXT_POS_AR) as never} /></Field>
        <Field label="بتظهر بعد" hint={`${t.at.toFixed(1)} ث`}><Slider min={0} max={5} step={0.1} value={t.at} onChange={(v) => update((s) => { s.text!.at = v; })} /></Field>
      </div>
    </Section>
  );
}

function WhiteboardTab({ scene, update }: { scene: Scene; update: Upd }) {
  const w = scene.whiteboard!;
  return (
    <Section title="السبورة">
      <Field label="العنوان"><Input value={w.title ?? ''} onChange={(e) => update((s) => { s.whiteboard!.title = e.target.value; })} /></Field>
      <Segmented className="w-full" value={w.layout} onChange={(v) => update((s) => { s.whiteboard!.layout = v; })} options={[{ value: 'flow', label: 'خطوات بأسهم' }, { value: 'list', label: 'قايمة' }, { value: 'single', label: 'أيقونة واحدة' }]} />
      {w.items.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <Select className="w-32" value={it.icon} onChange={(v) => update((s) => { s.whiteboard!.items[i].icon = v; })} options={opts(PROPS, PROP_AR) as never} />
          <Input value={it.label} onChange={(e) => update((s) => { s.whiteboard!.items[i].label = e.target.value; })} />
          <Button size="icon" variant="danger" disabled={w.items.length < 2} onClick={() => update((s) => { s.whiteboard!.items.splice(i, 1); })}><Trash2 /></Button>
        </div>
      ))}
      {w.items.length < 5 && <Button size="sm" variant="ghost" onClick={() => update((s) => { s.whiteboard!.items.push({ icon: 'bulb', label: '' }); })}><Plus />عنصر</Button>}
    </Section>
  );
}

function KineticTab({ scene, update }: { scene: Scene; update: Upd }) {
  const k = scene.kinetic!;
  return (
    <Section title="الكتابة المتحركة">
      <Field label="كلمة صغيرة فوق"><Input value={k.kicker ?? ''} onChange={(e) => update((s) => { s.kinetic!.kicker = e.target.value || undefined; })} /></Field>
      <Field label="العنوان الكبير"><Input value={k.main} onChange={(e) => update((s) => { s.kinetic!.main = e.target.value; })} /></Field>
      <Field label="جملة تحت"><Input value={k.sub ?? ''} onChange={(e) => update((s) => { s.kinetic!.sub = e.target.value || undefined; })} /></Field>
      <Field label="الألوان">
        <div className="flex gap-2">
          {(['yellow', 'coral', 'ink', 'mint', 'sky'] as const).map((p) => (
            <button key={p} title={PALETTE_AR[p]} onClick={() => update((s) => { s.kinetic!.palette = p; })} className={`size-8 rounded-full border-2 ${k.palette === p ? 'border-white' : 'border-transparent'}`} style={{ background: { yellow: '#FFD23F', coral: '#FF6B5B', ink: '#1B1B1B', mint: '#3DDC97', sky: '#4EA8DE' }[p] }} />
          ))}
        </div>
      </Field>
    </Section>
  );
}

function ChartTab({ scene, update }: { scene: Scene; update: Upd }) {
  const c = scene.chart!;
  return (
    <Section title="الإنفوجراف">
      <Field label="العنوان"><Input value={c.title ?? ''} onChange={(e) => update((s) => { s.chart!.title = e.target.value; })} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Segmented value={c.kind} onChange={(v) => update((s) => { s.chart!.kind = v; })} options={[{ value: 'bar', label: 'أعمدة' }, { value: 'number', label: 'رقم كبير' }]} />
        <Input value={c.unit} placeholder="الوحدة: % أو جنيه" onChange={(e) => update((s) => { s.chart!.unit = e.target.value; })} />
      </div>
      {c.items.map((it, i) => (
        <div key={i} className="flex items-center gap-2">
          <button title="تمييز" onClick={() => update((s) => { s.chart!.highlight = s.chart!.highlight === i ? undefined : i; })} className={`size-4 shrink-0 rounded-full border-2 ${c.highlight === i ? 'border-brand bg-brand' : 'border-line2'}`} />
          <Input value={it.label} onChange={(e) => update((s) => { s.chart!.items[i].label = e.target.value; })} />
          <Input type="number" className="w-24" value={it.value} onChange={(e) => update((s) => { s.chart!.items[i].value = Number(e.target.value) || 0; })} />
          <Button size="icon" variant="danger" disabled={c.items.length < 2} onClick={() => update((s) => { s.chart!.items.splice(i, 1); })}><Trash2 /></Button>
        </div>
      ))}
      {c.items.length < 8 && <Button size="sm" variant="ghost" onClick={() => update((s) => { s.chart!.items.push({ label: '', value: 10 }); })}><Plus />قيمة</Button>}
    </Section>
  );
}

function SoundTab({ scene, update }: { scene: Scene; update: Upd }) {
  return (
    <Section title="المؤثرات الصوتية" action={<Button size="sm" variant="ghost" onClick={() => update((s) => { s.sfx.push({ kind: 'pop', at: 0.5 }); })}><Plus />مؤثر</Button>}>
      {!scene.sfx.length && <p className="text-xs text-dim">مفيش مؤثرات في المشهد ده.</p>}
      {scene.sfx.map((x, i) => (
        <div key={i} className="flex items-center gap-2">
          <Select className="w-28" value={x.kind} onChange={(v) => update((s) => { s.sfx[i].kind = v; })} options={opts(SFX, SFX_AR) as never} />
          <Slider min={0} max={8} step={0.1} value={x.at} onChange={(v) => update((s) => { s.sfx[i].at = v; })} />
          <span className="w-10 text-left font-mono text-[11px] text-dim">{x.at.toFixed(1)}ث</span>
          <Button size="icon" variant="danger" onClick={() => update((s) => { s.sfx.splice(i, 1); })}><Trash2 /></Button>
        </div>
      ))}
    </Section>
  );
}
