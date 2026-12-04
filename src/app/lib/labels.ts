import { Clapperboard, PenTool, Type, BarChart3 } from 'lucide-react';

export const TYPE_META = {
  stick: { label: 'ستيك مان', desc: 'شخصيات بتتحرك وأدوات ومواقف', color: '#F5A524', icon: Clapperboard },
  whiteboard: { label: 'سبورة بيضاء', desc: 'أيقونات بتترسم بالقلم وتتوصل بأسهم', color: '#5AB0FF', icon: PenTool },
  kinetic: { label: 'كتابة متحركة', desc: 'كلمة كبيرة على خلفية ملونة', color: '#FF6B9A', icon: Type },
  chart: { label: 'إنفوجراف', desc: 'أعمدة أو رقم كبير بيعدّ', color: '#4ADE80', icon: BarChart3 },
} as const;

export const POSE_AR: Record<string, string> = { stand: 'واقف', wave: 'بيسلّم', point: 'بيشاور', think: 'بيفكر', cheer: 'فرحان', shrug: 'مش عارف', sad: 'زعلان', shock: 'مصدوم', sit: 'قاعد', phone: 'ماسك موبايل', hold: 'شايل حاجة', facepalm: 'إيده على وشه', crossed: 'مربّع إيديه', present: 'بيعرض', run: 'بيجري', walk: 'ماشي' };
export const EMOTION_AR: Record<string, string> = { happy: 'مبسوط', laugh: 'بيضحك', neutral: 'عادي', sad: 'حزين', angry: 'متعصب', shock: 'مصدوم', think: 'بيفكر', scared: 'خايف', bored: 'زهقان', love: 'بيحب' };
export const LOOK_AR: Record<string, string> = { plain: 'بسيط', cap: 'كاب', hijab: 'حجاب', glasses: 'نضارة', tie: 'كرافتة', beard: 'دقن', chef: 'شيف', kid: 'طفل', elder: 'كبير في السن', ponytail: 'ديل حصان' };
export const ACTION_AR: Record<string, string> = { idle: 'ثابت', talk: 'بيتكلم', walk: 'بيمشي', run: 'بيجري', jump: 'بينط', nod: 'بيهز راسه' };
export const BG_AR: Record<string, string> = { none: 'ورقة فاضية', room: 'أوضة', office: 'مكتب', street: 'شارع', classroom: 'فصل', kitchen: 'مطبخ', nature: 'طبيعة', stage: 'مسرح' };
export const PROP_AR: Record<string, string> = { phone: 'موبايل', laptop: 'لابتوب', money: 'فلوس', clock: 'ساعة', bulb: 'لمبة فكرة', book: 'كتاب', coffee: 'قهوة', bag: 'شنطة', exclaim: 'علامة تعجب', question: 'علامة استفهام', heart: 'قلب', chartUp: 'رسم طالع', chartDown: 'رسم نازل', gift: 'هدية', box: 'صندوق', board: 'سبورة', couch: 'كنبة', desk: 'مكتب', chair: 'كرسي', tree: 'شجرة', door: 'باب', bed: 'سرير', car: 'عربية', house: 'بيت', trophy: 'كاس', target: 'هدف', calendar: 'نتيجة', brain: 'مخ', bell: 'جرس', check: 'صح', cross: 'غلط', arrow: 'سهم' };
export const SFX_AR: Record<string, string> = { pop: 'بوب', whoosh: 'ووش', click: 'كليك', ding: 'دينج', tick: 'تكتكة', boom: 'بووم', swoosh: 'سووش', notify: 'إشعار' };
export const TEXT_KIND_AR: Record<string, string> = { headline: 'عنوان', keyword: 'كلمة مهمة', subtitle: 'جملة صغيرة', big: 'كبير جدًا' };
export const TEXT_ANIM_AR: Record<string, string> = { slam: 'خبطة', type: 'كتابة', fade: 'ظهور ناعم', pop: 'نطّة', none: 'من غير حركة' };
export const TEXT_POS_AR: Record<string, string> = { top: 'فوق', center: 'النص', bottom: 'تحت', 'top-right': 'فوق يمين', 'top-left': 'فوق شمال' };
export const PALETTE_AR: Record<string, string> = { yellow: 'أصفر', coral: 'مرجاني', ink: 'غامق', mint: 'نعناعي', sky: 'سماوي' };
export const THEME_AR: Record<string, string> = { classic: 'ورق أبيض', warm: 'دافي', night: 'ليلي' };

export const opts = (list: readonly string[], ar: Record<string, string>) => list.map((v) => ({ value: v, label: ar[v] ?? v }));
