import { z } from 'zod';

/**
 * صيغة المشروع (Storyboard). نفس الملف بيستخدمه المحرر والمعاينة والتصدير،
 * وهو نفس الشكل اللي بنطلبه من ChatGPT أو Gemini.
 */

export const SCENE_TYPES = ['stick', 'whiteboard', 'kinetic', 'chart'] as const;
export const THEMES = ['classic', 'warm', 'night'] as const;
export const POSES = [
  'stand', 'wave', 'point', 'think', 'cheer', 'shrug', 'sad', 'shock', 'sit',
  'phone', 'hold', 'facepalm', 'crossed', 'present', 'run', 'walk',
] as const;
export const EMOTIONS = ['happy', 'laugh', 'neutral', 'sad', 'angry', 'shock', 'think', 'scared', 'bored', 'love'] as const;
export const LOOKS = ['plain', 'cap', 'hijab', 'glasses', 'tie', 'beard', 'chef', 'kid', 'elder', 'ponytail'] as const;
export const ACTIONS = ['idle', 'talk', 'walk', 'run', 'jump', 'nod'] as const;
export const PROPS = [
  'phone', 'laptop', 'money', 'clock', 'bulb', 'book', 'coffee', 'bag', 'exclaim', 'question',
  'heart', 'chartUp', 'chartDown', 'gift', 'box', 'board', 'couch', 'desk', 'chair', 'tree',
  'door', 'bed', 'car', 'house', 'trophy', 'target', 'calendar', 'brain', 'bell', 'check', 'cross', 'arrow',
] as const;
export const BACKGROUNDS = ['none', 'room', 'office', 'street', 'classroom', 'kitchen', 'nature', 'stage'] as const;
export const TEXT_KINDS = ['headline', 'keyword', 'subtitle', 'big'] as const;
export const TEXT_ANIMS = ['slam', 'type', 'fade', 'pop', 'none'] as const;
export const TEXT_POS = ['top', 'center', 'bottom', 'top-right', 'top-left'] as const;
export const FONTS = ['Readex Pro', 'Cairo', 'Lalezar', 'Tajawal', 'IBM Plex Sans Arabic'] as const;
export const SFX = ['pop', 'whoosh', 'click', 'ding', 'tick', 'boom', 'swoosh', 'notify'] as const;

const num01 = z.number().min(0).max(1);

export const CharacterSchema = z.object({
  id: z.string().default('hero'),
  look: z.enum(LOOKS).default('plain'),
  pose: z.enum(POSES).default('stand'),
  toPose: z.enum(POSES).optional(),
  emotion: z.enum(EMOTIONS).default('happy'),
  action: z.enum(ACTIONS).default('idle'),
  x: num01.default(0.35),
  toX: num01.optional(),
  scale: z.number().min(0.3).max(2.5).default(1),
  facing: z.union([z.literal(1), z.literal(-1)]).default(1),
});

export const PropSchema = z.object({
  kind: z.enum(PROPS),
  x: num01.default(0.7),
  y: num01.default(0.6),
  scale: z.number().min(0.2).max(4).default(1),
  label: z.string().optional(),
  accent: z.boolean().default(false),
  enter: z.enum(['none', 'pop', 'fade', 'draw']).default('pop'),
  at: z.number().min(0).default(0.2),
});

export const TextOverlaySchema = z.object({
  content: z.string(),
  kind: z.enum(TEXT_KINDS).default('keyword'),
  anim: z.enum(TEXT_ANIMS).default('slam'),
  pos: z.enum(TEXT_POS).default('top-right'),
  at: z.number().min(0).default(0.3),
});

export const WhiteboardSchema = z.object({
  title: z.string().optional(),
  layout: z.enum(['single', 'flow', 'list']).default('flow'),
  items: z.array(z.object({ icon: z.enum(PROPS), label: z.string().default('') })).min(1).max(5),
});

export const KineticSchema = z.object({
  kicker: z.string().optional(),
  main: z.string(),
  sub: z.string().optional(),
  palette: z.enum(['yellow', 'coral', 'ink', 'mint', 'sky']).default('yellow'),
});

export const ChartSchema = z.object({
  title: z.string().optional(),
  kind: z.enum(['bar', 'number']).default('bar'),
  unit: z.string().default(''),
  items: z.array(z.object({ label: z.string(), value: z.number() })).min(1).max(8),
  highlight: z.number().int().min(0).optional(),
});

export const SfxSchema = z.object({ kind: z.enum(SFX), at: z.number().min(0) });

export const SceneSchema = z.object({
  id: z.string(),
  type: z.enum(SCENE_TYPES).default('stick'),
  title: z.string().default(''),
  narration: z.string().default(''),
  /** المدة بالثواني. لو فاضية بتتحسب من طول الصوت. */
  duration: z.number().min(1).max(60).optional(),
  background: z.enum(BACKGROUNDS).default('none'),
  camera: z.object({ zoomFrom: z.number().default(1), zoomTo: z.number().default(1.04) }).default({}),
  characters: z.array(CharacterSchema).max(4).default([]),
  props: z.array(PropSchema).max(8).default([]),
  text: TextOverlaySchema.optional(),
  whiteboard: WhiteboardSchema.optional(),
  kinetic: KineticSchema.optional(),
  chart: ChartSchema.optional(),
  /** صورة من المستخدم (مسار محلي أو data URL) بتتحط كخلفية للمشهد. */
  image: z.string().optional(),
  imagePrompt: z.string().optional(),
  sfx: z.array(SfxSchema).default([]),
});

export const ProjectSchema = z.object({
  version: z.literal(1).default(1),
  title: z.string().default('مشروع جديد'),
  ratio: z.enum(['16:9', '9:16']).default('16:9'),
  fps: z.number().int().min(12).max(60).default(30),
  theme: z.enum(THEMES).default('classic'),
  font: z.enum(FONTS).default('Readex Pro'),
  captions: z.object({ enabled: z.boolean().default(true), font: z.enum(FONTS).default('Readex Pro') }).default({}),
  voice: z.object({
    mode: z.enum(['edge', 'file', 'none']).default('edge'),
    voiceId: z.string().default('ar-EG-SalmaNeural'),
    rate: z.string().default('+0%'),
    file: z.string().optional(),
  }).default({}),
  music: z.object({ file: z.string().optional(), volume: z.number().min(0).max(1).default(0.12) }).default({}),
  scenes: z.array(SceneSchema).min(1),
});

export type Project = z.infer<typeof ProjectSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type Prop = z.infer<typeof PropSchema>;
export type TextOverlay = z.infer<typeof TextOverlaySchema>;
export type ProjectInput = z.input<typeof ProjectSchema>;

/** التوقيت الفعلي للكلام: بيتملي بعد توليد الصوت أو تحليل ملف الصوت. */
export interface WordTiming { text: string; start: number; end: number }
export interface SceneAudio { file?: string; duration: number; words: WordTiming[] }
export type AudioMap = Record<string, SceneAudio>;

export function parseProject(input: unknown): Project {
  return ProjectSchema.parse(input);
}

export function safeParseProject(input: unknown) {
  return ProjectSchema.safeParse(input);
}
