import { ACTIONS, BACKGROUNDS, EMOTIONS, LOOKS, POSES, PROPS, SFX, ProjectSchema, type Project, type ProjectInput } from './schema';

export interface PromptOptions {
  source: 'topic' | 'script';
  text: string;
  ratio: '16:9' | '9:16';
  minutes: number;
  /** أنواع المشاهد المسموحة */
  types: ('stick' | 'whiteboard' | 'kinetic' | 'chart')[];
  dialect: string;
}

/** البرومبت اللي المستخدم بينسخه لـ ChatGPT أو Gemini عشان يرجع ستوري بورد جاهز. */
export function buildStoryboardPrompt(o: PromptOptions): string {
  const scenesCount = Math.max(4, Math.round(o.minutes * 60 / 7));
  const typesAr: Record<string, string> = { stick: 'stick (مشهد ستيك مان بشخصيات وأدوات)', whiteboard: 'whiteboard (سبورة بيضاء: أيقونات بتترسم وتتوصل بأسهم)', kinetic: 'kinetic (كتابة متحركة: كلمة كبيرة على خلفية ملونة)', chart: 'chart (إنفوجراف: أعمدة أو رقم كبير)' };
  const src = o.source === 'topic'
    ? `الموضوع: «${o.text.trim()}»\nاكتب سكريبت تعليق صوتي جذاب ${o.dialect} مدته حوالي ${o.minutes} دقيقة، وقسّمه لمشاهد.`
    : `ده السكريبت بتاعي. متغيّرش الكلام، قسّمه بس على مشاهد بالترتيب:\n"""\n${o.text.trim()}\n"""`;
  return `إنت مخرج فيديوهات ستيك مان محترف لقنوات يوتيوب وتيك توك.
${src}

المطلوب: ستوري بورد بصيغة JSON بالظبط زي المثال تحت. حوالي ${scenesCount} مشهد، كل مشهد من 5 لـ 10 ثواني.
قواعد مهمة:
- أول مشهد لازم يشد الانتباه في أول 3 ثواني (سؤال أو مفاجأة أو رقم).
- نوّع بين أنواع المشاهد المسموحة: ${o.types.map((t) => typesAr[t]).join('، ')}.
- "narration" هو الكلام اللي هيتقال في المشهد (${o.dialect}). جمل قصيرة وطبيعية.
- "text" كلمة أو جملة قصيرة جدًا تظهر على الشاشة (أقل من 5 كلمات).
- استخدم القيم دي بس:
  pose: ${POSES.join(', ')}
  emotion: ${EMOTIONS.join(', ')}
  look: ${LOOKS.join(', ')}
  action: ${ACTIONS.join(', ')}
  props kind: ${PROPS.join(', ')}
  background: ${BACKGROUNDS.join(', ')}
  sfx kind: ${SFX.join(', ')}
  text kind: headline, keyword, subtitle, big — anim: slam, type, fade, pop — pos: top, center, bottom, top-right, top-left
  kinetic palette: yellow, coral, ink, mint, sky
- x و y أرقام من 0 لـ 1 (مكان على الشاشة). الشخصية الأساسية خليها نفس الـ look في كل المشاهد.
- "imagePrompt" وصف إنجليزي قصير لصورة المشهد لو حبيت أولّدها (stick figure, line art, no text).
- رجّع JSON بس، من غير أي شرح.

مثال للشكل:
\`\`\`json
${JSON.stringify(EXAMPLE, null, 2)}
\`\`\`
المقاس: ${o.ratio}.`;
}

const EXAMPLE: ProjectInput = {
  title: 'عنوان الفيديو',
  scenes: [
    { id: 's1', type: 'kinetic', title: 'الافتتاحية', narration: 'جملة افتتاحية تشد الانتباه؟', kinetic: { kicker: 'كلمة صغيرة', main: 'العنوان الكبير', sub: 'جملة توضيحية', palette: 'yellow' }, sfx: [{ kind: 'boom', at: 0.3 }] },
    { id: 's2', type: 'stick', title: 'الموقف', narration: 'الكلام اللي بيتقال هنا.', background: 'room', characters: [{ id: 'hero', look: 'cap', pose: 'phone', emotion: 'happy', action: 'idle', x: 0.35 }], props: [{ kind: 'clock', x: 0.72, y: 0.4, scale: 1, enter: 'pop', at: 0.5 }], text: { content: 'كلمة مهمة', kind: 'keyword', anim: 'slam', pos: 'top-right', at: 0.4 }, imagePrompt: 'stick figure sitting on a couch holding a phone, clock on wall, black line art on white', sfx: [{ kind: 'click', at: 0.6 }] },
    { id: 's3', type: 'whiteboard', title: 'الشرح', narration: 'خطوة، وبعدها خطوة، والنتيجة.', whiteboard: { title: 'إزاي بيحصل؟', layout: 'flow', items: [{ icon: 'target', label: 'البداية' }, { icon: 'brain', label: 'التفكير' }, { icon: 'trophy', label: 'النتيجة' }] } },
    { id: 's4', type: 'chart', title: 'الأرقام', narration: 'والأرقام بتقول كده.', chart: { title: 'عنوان الرسم', kind: 'bar', unit: '%', items: [{ label: 'أ', value: 20 }, { label: 'ب', value: 60 }], highlight: 1 } },
  ],
};

/** يطلّع JSON من رد ChatGPT/Gemini حتى لو فيه كلام أو ```json حواليه. */
export function extractJson(text: string): unknown {
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const body = fence ? fence[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('مش لاقي JSON في الرد. اتأكد إنك نسخت الرد كله.');
  const raw = body.slice(start, end + 1).replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1');
  return JSON.parse(raw);
}

const pick = <T extends readonly string[]>(list: T, v: unknown, d: T[number]): T[number] => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T[number]) : d);
const n01 = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0, v)) : d);

/** يصلّح الأخطاء الشائعة في رد الذكاء الاصطناعي بدل ما يرفض المشروع كله. */
export function normalizeProject(raw: any, defaults: Partial<Project> = {}): Project {
  const scenes = (Array.isArray(raw?.scenes) ? raw.scenes : []).map((s: any, i: number) => {
    const type = pick(['stick', 'whiteboard', 'kinetic', 'chart'] as const, s?.type, 'stick');
    const out: any = { ...s, id: String(s?.id ?? `s${i + 1}`) + (raw.scenes.slice(0, i).some((p: any) => p?.id === s?.id) ? `_${i}` : ''), type, title: String(s?.title ?? ''), narration: String(s?.narration ?? '') };
    out.background = pick(BACKGROUNDS, s?.background, 'none');
    out.characters = (Array.isArray(s?.characters) ? s.characters : []).slice(0, 4).map((c: any, j: number) => ({
      id: String(c?.id ?? `c${j}`), look: pick(LOOKS, c?.look, 'plain'), pose: pick(POSES, c?.pose, 'stand'),
      ...(c?.toPose && (POSES as readonly string[]).includes(c.toPose) ? { toPose: c.toPose } : {}),
      emotion: pick(EMOTIONS, c?.emotion, 'happy'), action: pick(ACTIONS, c?.action, 'idle'), x: n01(c?.x, 0.35),
      ...(typeof c?.toX === 'number' ? { toX: n01(c.toX, 0.6) } : {}), scale: typeof c?.scale === 'number' ? Math.min(2.5, Math.max(0.3, c.scale)) : 1, facing: c?.facing === -1 ? -1 : 1,
    }));
    if (type === 'stick' && out.characters.length === 0) out.characters = [{ id: 'hero', look: 'plain', pose: 'stand', emotion: 'happy', action: 'talk', x: 0.35 }];
    out.props = (Array.isArray(s?.props) ? s.props : []).filter((p: any) => (PROPS as readonly string[]).includes(p?.kind)).slice(0, 8).map((p: any) => ({
      kind: p.kind, x: n01(p.x, 0.7), y: n01(p.y, 0.5), scale: typeof p.scale === 'number' ? Math.min(4, Math.max(0.2, p.scale)) : 1,
      label: typeof p.label === 'string' ? p.label : undefined, accent: !!p.accent, enter: pick(['none', 'pop', 'fade', 'draw'] as const, p.enter, 'pop'), at: typeof p.at === 'number' ? Math.max(0, p.at) : 0.3,
    }));
    out.sfx = (Array.isArray(s?.sfx) ? s.sfx : []).filter((x: any) => (SFX as readonly string[]).includes(x?.kind)).map((x: any) => ({ kind: x.kind, at: typeof x.at === 'number' ? Math.max(0, x.at) : 0 }));
    if (s?.text) {
      const t = typeof s.text === 'string' ? { content: s.text } : s.text;
      out.text = { content: String(t.content ?? ''), kind: pick(['headline', 'keyword', 'subtitle', 'big'] as const, t.kind, 'keyword'), anim: pick(['slam', 'type', 'fade', 'pop', 'none'] as const, t.anim, 'slam'), pos: pick(['top', 'center', 'bottom', 'top-right', 'top-left'] as const, t.pos, 'top-right'), at: typeof t.at === 'number' ? t.at : 0.3 };
      if (!out.text.content) delete out.text;
    }
    if (type === 'whiteboard') {
      const items = (Array.isArray(s?.whiteboard?.items) ? s.whiteboard.items : []).slice(0, 5).map((it: any) => ({ icon: pick(PROPS, it?.icon, 'bulb'), label: String(it?.label ?? '') }));
      out.whiteboard = { title: s?.whiteboard?.title, layout: pick(['single', 'flow', 'list'] as const, s?.whiteboard?.layout, items.length > 1 ? 'flow' : 'single'), items: items.length ? items : [{ icon: 'bulb', label: out.title }] };
    }
    if (type === 'kinetic') out.kinetic = { kicker: s?.kinetic?.kicker, main: String(s?.kinetic?.main ?? out.title ?? ''), sub: s?.kinetic?.sub, palette: pick(['yellow', 'coral', 'ink', 'mint', 'sky'] as const, s?.kinetic?.palette, 'yellow') };
    if (type === 'chart') {
      const items = (Array.isArray(s?.chart?.items) ? s.chart.items : []).filter((it: any) => typeof it?.value === 'number').slice(0, 8).map((it: any) => ({ label: String(it.label ?? ''), value: it.value }));
      out.chart = { title: s?.chart?.title, kind: pick(['bar', 'number'] as const, s?.chart?.kind, items.length > 1 ? 'bar' : 'number'), unit: String(s?.chart?.unit ?? ''), items: items.length ? items : [{ label: out.title, value: 100 }], highlight: typeof s?.chart?.highlight === 'number' ? Math.min(items.length - 1, Math.max(0, s.chart.highlight)) : undefined };
    }
    if (typeof s?.duration !== 'number') delete out.duration;
    return out;
  });
  if (!scenes.length) throw new Error('الرد مفيهوش مشاهد.');
  // الإعدادات العامة لو موجودة في الملف (مشروع محفوظ أو مثال)، وإلا الافتراضي
  const top: Record<string, unknown> = {};
  for (const k of ['ratio', 'fps', 'theme', 'font', 'captions', 'voice', 'music'] as const) {
    if (raw?.[k] !== undefined && ProjectSchema.shape[k].safeParse(raw[k]).success) top[k] = raw[k];
  }
  return ProjectSchema.parse({ ...defaults, ...top, title: String(raw?.title ?? defaults.title ?? 'مشروع جديد'), scenes });
}

/** برومبت لتوليد صورة مشهد على ChatGPT/Gemini بنفس الستايل. */
export function imagePromptFor(scene: { imagePrompt?: string; title: string; narration: string }, ratio: string, theme: string): string {
  const look = theme === 'night' ? 'white line art on a dark charcoal background, soft TV glow' : theme === 'warm' ? 'warm hand-drawn colored pencil on cream paper' : 'clean black line art on a white background, minimal';
  const desc = scene.imagePrompt || `${scene.title}: ${scene.narration}`;
  return `Simple stick figure illustration, ${look}. Scene: ${desc}. Round head, thin limbs, expressive pose, lots of empty space, no text, no letters, aspect ratio ${ratio}.`;
}
