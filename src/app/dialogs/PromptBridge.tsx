import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ClipboardPaste, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { buildStoryboardPrompt, extractJson, normalizeProject, type PromptOptions } from '@/engine/prompt';
import type { Project } from '@/engine/schema';
import { Button } from '../components/ui/button';
import { Dialog } from '../components/ui/dialog';
import { Textarea } from '../components/ui/fields';
import { api } from '../lib/api';
import { cn } from '../lib/utils';

/** جسر ChatGPT/Gemini: ننسخ البرومبت، المستخدم يلصق الرد، ونحوّله لمشروع. مجاني بالكامل. */
export function PromptBridge({ open, onOpenChange, options, onProject }: { open: boolean; onOpenChange: (v: boolean) => void; options: PromptOptions; onProject: (p: Project) => void }) {
  const prompt = useMemo(() => buildStoryboardPrompt(options), [options]);
  const [step, setStep] = useState<1 | 2>(1);
  const [copied, setCopied] = useState(false);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  const copy = async () => { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const submit = () => {
    try {
      const p = normalizeProject(extractJson(reply), { ratio: options.ratio });
      setError(''); onProject(p);
    } catch (e) { setError((e as Error).message.startsWith('مش') ? (e as Error).message : 'الرد مش مفهوم. اتأكد إنك نسخت الـ JSON كله، أو اطلب من الذكاء الاصطناعي يرجّعه تاني.'); }
  };
  const close = (v: boolean) => { onOpenChange(v); if (!v) { setStep(1); setError(''); } };

  return (
    <Dialog open={open} onOpenChange={close} className="w-[min(760px,94vw)]" title="حوّل فكرتك لستوري بورد" description="مجانًا عن طريق ChatGPT أو Gemini: انسخ، الصق، وخلاص."
      footer={step === 1
        ? <><Button variant="primary" onClick={() => setStep(2)}>جبت الرد <ArrowLeft /></Button><Button variant="ghost" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? 'اتنسخ' : 'انسخ تاني'}</Button></>
        : <><Button variant="primary" disabled={!reply.trim()} onClick={submit}><Sparkles />اعمل المشاهد</Button><Button variant="ghost" onClick={() => setStep(1)}>رجوع</Button></>}>
      <div className="mb-5 flex items-center gap-3 text-xs">
        {[['1', 'انسخ البرومبت'], ['2', 'الصق الرد']].map(([n, l], i) => (
          <div key={n} className="flex items-center gap-2">
            <span className={cn('flex size-6 items-center justify-center rounded-full font-semibold', step > i ? 'bg-brand text-brand-ink' : 'bg-raised text-dim')}>{n}</span>
            <span className={step > i ? 'text-fg' : 'text-dim'}>{l}</span>
            {i === 0 && <span className="mx-2 h-px w-10 bg-line2" />}
          </div>
        ))}
      </div>
      {step === 1 ? (
        <div className="space-y-4">
          <div className="relative">
            <pre className="font-sans max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-line bg-card p-4 text-xs leading-6 text-muted">{prompt}</pre>
            <Button size="sm" variant="primary" className="absolute left-3 top-3" onClick={copy}>{copied ? <Check /> : <Copy />}{copied ? 'اتنسخ' : 'انسخ'}</Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[['ChatGPT', 'https://chatgpt.com/', '#10A37F'], ['Gemini', 'https://gemini.google.com/app', '#4E8CF5']].map(([n, u, c]) => (
              <button key={n} onClick={() => { copy(); api.openExternal(u); }} className="flex items-center justify-between rounded-xl border border-line2 bg-card px-4 py-3 text-sm hover:border-white/30">
                <span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: c }} />انسخ وافتح {n}</span><ExternalLink className="size-4 text-dim" />
              </button>
            ))}
          </div>
          <p className="text-xs text-dim">الصق البرومبت هناك، واستنى الرد، وبعدين انسخ الرد كله وارجع هنا.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Textarea dir="ltr" rows={12} value={reply} onChange={(e) => setReply(e.target.value)} placeholder='{ "title": ..., "scenes": [ ... ] }' className="font-mono text-xs leading-5" />
            <Button size="sm" variant="secondary" className="absolute left-3 top-3" onClick={async () => setReply(await navigator.clipboard.readText())}><ClipboardPaste />الصق</Button>
          </div>
          {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}
          <p className="text-xs text-dim">مش لازم الرد يكون مظبوط 100%. التطبيق بيصلّح الأخطاء الصغيرة لوحده.</p>
        </div>
      )}
    </Dialog>
  );
}
