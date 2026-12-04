import * as T from '@radix-ui/react-tabs';
import { cn } from '../../lib/utils';

export const Tabs = (p: T.TabsProps) => <T.Root dir="rtl" {...p} />;
export const TabsList = ({ className, ...p }: T.TabsListProps) => <T.List className={cn('flex gap-1 border-b border-line px-3', className)} {...p} />;
export const TabsTrigger = ({ className, ...p }: T.TabsTriggerProps) => (
  <T.Trigger className={cn('relative -mb-px flex items-center gap-1.5 border-b-2 border-transparent px-2.5 py-2.5 text-xs font-medium text-dim transition hover:text-muted data-[state=active]:border-brand data-[state=active]:text-fg [&_svg]:size-3.5', className)} {...p} />
);
export const TabsContent = ({ className, ...p }: T.TabsContentProps) => <T.Content className={cn('outline-none', className)} {...p} />;
