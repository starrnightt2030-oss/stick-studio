import { forwardRef } from 'react';
import * as SliderP from '@radix-ui/react-slider';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

const base = 'w-full rounded-lg border border-line2 bg-card px-3 text-sm text-fg placeholder:text-dim outline-none transition focus:border-brand/70 focus:ring-2 focus:ring-brand/15';

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, r) => (
  <input ref={r} className={cn(base, 'h-9', className)} {...p} />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, r) => (
  <textarea ref={r} className={cn(base, 'py-2 leading-7 resize-none', className)} {...p} />
));
Textarea.displayName = 'Textarea';

export function Select<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: readonly (T | { value: T; label: string })[]; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className={cn(base, 'h-9 appearance-none pl-8 cursor-pointer')}>
        {options.map((o) => { const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label; return <option key={v} value={v}>{l}</option>; })}
      </select>
      <ChevronDown className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-dim" />
    </div>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="flex items-center justify-between text-xs font-medium text-muted">{label}{hint && <span className="text-dim font-normal">{hint}</span>}</span>
      {children}
    </label>
  );
}

export function Slider({ value, onChange, min = 0, max = 1, step = 0.01, className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; className?: string }) {
  return (
    <SliderP.Root dir="rtl" value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} className={cn('relative flex h-5 w-full touch-none select-none items-center', className)}>
      <SliderP.Track className="relative h-1 grow rounded-full bg-line2"><SliderP.Range className="absolute h-full rounded-full bg-brand" /></SliderP.Track>
      <SliderP.Thumb className="block size-3.5 rounded-full border-2 border-brand bg-bg outline-none focus-visible:ring-4 focus-visible:ring-brand/25" />
    </SliderP.Root>
  );
}

export function Switch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line2')}>
      <span className={cn('absolute top-0.5 size-4 rounded-full bg-white shadow transition-all', checked ? 'right-[18px]' : 'right-0.5')} />
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-lg border border-line2 bg-card p-0.5', className)}>
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={cn('flex-1 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition', value === o.value ? 'bg-raised text-fg shadow-[inset_0_0_0_1px_#2A2A32]' : 'text-dim hover:text-muted')}>{o.label}</button>
      ))}
    </div>
  );
}

export function Badge({ children, color, className }: { children: React.ReactNode; color?: string; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold', className)} style={color ? { color, background: color + '1f' } : undefined}>{children}</span>;
}
