import { useState } from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Home as HomeIcon, Library as LibIcon, HelpCircle } from 'lucide-react';
import type { StoredProject } from '@/shared/ipc';
import { Toaster } from './components/Toast';
import { Editor } from './pages/Editor';
import { Help } from './pages/Help';
import { Home } from './pages/Home';
import { Library } from './pages/Library';
import { cn } from './lib/utils';

type Page = 'home' | 'library' | 'help';

export function App() {
  const [page, setPage] = useState<Page>('home');
  const [open, setOpen] = useState<StoredProject | null>(null);
  const NAV = [{ id: 'home', label: 'الرئيسية', icon: HomeIcon }, { id: 'library', label: 'المكتبة', icon: LibIcon }, { id: 'help', label: 'إزاي أستخدمه', icon: HelpCircle }] as const;
  return (
    <Tooltip.Provider delayDuration={300}>
      <div dir="rtl" className="flex h-full">
        {open ? <div className="min-w-0 flex-1"><Editor key={open.id} initial={open} back={() => setOpen(null)} /></div> : (
          <>
            <nav className="flex w-[68px] shrink-0 flex-col items-center gap-2 border-l border-line bg-panel py-4">
              <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-brand font-display text-lg font-black text-brand-ink">س</div>
              {NAV.map((n) => (
                <Tooltip.Root key={n.id}>
                  <Tooltip.Trigger asChild>
                    <button onClick={() => setPage(n.id)} className={cn('flex size-10 items-center justify-center rounded-xl transition', page === n.id ? 'bg-raised text-brand' : 'text-dim hover:bg-hover hover:text-fg')}><n.icon className="size-5" /></button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal><Tooltip.Content side="left" sideOffset={8} className="rounded-md bg-raised px-2 py-1 text-xs shadow-lg">{n.label}</Tooltip.Content></Tooltip.Portal>
                </Tooltip.Root>
              ))}
            </nav>
            <div className="min-w-0 flex-1">
              {page === 'home' && <Home open={setOpen} />}
              {page === 'library' && <Library />}
              {page === 'help' && <Help />}
            </div>
          </>
        )}
      </div>
      <Toaster />
    </Tooltip.Provider>
  );
}
