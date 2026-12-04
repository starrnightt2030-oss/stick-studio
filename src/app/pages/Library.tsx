import { useEffect, useMemo, useRef, useState } from 'react';
import { drawIcon } from '@/engine/draw';
import { BACKGROUNDS, EMOTIONS, LOOKS, parseProject, POSES, PROPS, type Scene } from '@/engine/schema';
import { SceneThumb } from '../components/SceneThumb';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from '../components/Toast';
import { fonts } from '../lib/canvas';
import { BG_AR, EMOTION_AR, LOOK_AR, POSE_AR, PROP_AR } from '../lib/labels';

const base = parseProject({ title: 'lib', captions: { enabled: false }, voice: { mode: 'none' }, scenes: [{ id: 'x', narration: '' }] });
const empty = { images: new Map() };
const stick = (c: Partial<Scene['characters'][number]>, bg: Scene['background'] = 'none'): Scene => ({ ...base.scenes[0], id: JSON.stringify(c) + bg, type: 'stick', background: bg, camera: { zoomFrom: 1.25, zoomTo: 1.25 }, characters: bg === 'none' || c.pose ? [{ id: 'h', look: 'plain', pose: 'stand', emotion: 'happy', action: 'idle', x: 0.5, scale: 1.9, facing: 1, ...c }] : [] });

function Icon({ name }: { name: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { fonts().then(() => { const c = ref.current!; const x = c.getContext('2d')!; x.fillStyle = '#F7F7F4'; x.fillRect(0, 0, 160, 160); drawIcon(x, name, 80, 80, 96, '#1B1B1B'); }); }, [name]);
  return <canvas ref={ref} width={160} height={160} className="w-full rounded-md" />;
}

function Card({ label, code, children }: { label: string; code: string; children: React.ReactNode }) {
  return (
    <button onClick={() => { navigator.clipboard.writeText(code); toast(`اتنسخ: ${code}`); }} className="group rounded-xl border border-line bg-card p-2 text-right transition hover:border-brand/50">
      {children}
      <div className="mt-2 flex items-center justify-between px-1"><span className="text-xs font-medium">{label}</span><code className="text-[10px] text-dim group-hover:text-brand">{code}</code></div>
    </button>
  );
}

export function Library() {
  const [tab, setTab] = useState('poses');
  const groups = useMemo(() => ({
    poses: POSES.map((p) => ({ k: p, l: POSE_AR[p], s: stick({ pose: p, emotion: p === 'sad' ? 'sad' : p === 'shock' ? 'shock' : p === 'think' ? 'think' : 'happy', action: p === 'walk' || p === 'run' ? p : 'idle' }) })),
    looks: LOOKS.map((l) => ({ k: l, l: LOOK_AR[l], s: stick({ look: l, pose: 'wave' }) })),
    emotions: EMOTIONS.map((e) => ({ k: e, l: EMOTION_AR[e], s: stick({ emotion: e, scale: 2.1, pose: 'stand' }) })),
    backgrounds: BACKGROUNDS.map((b) => ({ k: b, l: BG_AR[b], s: stick({}, b) })),
  }), []);
  const count = POSES.length + LOOKS.length + EMOTIONS.length + PROPS.length + BACKGROUNDS.length;
  return (
    <div className="flex h-full flex-col">
      <div className="px-8 pt-8">
        <h1 className="font-display text-2xl font-bold">المكتبة</h1>
        <p className="mt-1 text-sm text-muted">{count} عنصر بتترسم بالمحرك نفسه. دوس على أي عنصر عشان تنسخ اسمه.</p>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mt-4 flex min-h-0 flex-1 flex-col">
        <TabsList className="px-8">
          <TabsTrigger value="poses">الوقفات ({POSES.length})</TabsTrigger>
          <TabsTrigger value="looks">الأشكال ({LOOKS.length})</TabsTrigger>
          <TabsTrigger value="emotions">الإحساسات ({EMOTIONS.length})</TabsTrigger>
          <TabsTrigger value="props">الأدوات والأيقونات ({PROPS.length})</TabsTrigger>
          <TabsTrigger value="backgrounds">الخلفيات ({BACKGROUNDS.length})</TabsTrigger>
        </TabsList>
        <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
          {(['poses', 'looks', 'emotions', 'backgrounds'] as const).map((g) => (
            <TabsContent key={g} value={g} className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
              {tab === g && groups[g].map((x) => <Card key={x.k} label={x.l} code={x.k}><SceneThumb project={base} scene={x.s} assets={empty} at={0.5} /></Card>)}
            </TabsContent>
          ))}
          <TabsContent value="props" className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3">
            {PROPS.map((p) => <Card key={p} label={PROP_AR[p]} code={p}><Icon name={p} /></Card>)}
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
