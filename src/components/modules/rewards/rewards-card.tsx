import type { ReactNode } from 'react';

import { Card, CardContent } from '@components/ui';
import { cn } from '@helpers';

interface RewardsCardProps {
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

/** White card with the regular text color, shared by the points screens. */
export function RewardsCard({ className, contentClassName, children }: Readonly<RewardsCardProps>) {
  return (
    <Card className={cn('border-border bg-white py-5 text-foreground', className)}>
      <CardContent className={cn('grid gap-3 px-5', contentClassName)}>{children}</CardContent>
    </Card>
  );
}
