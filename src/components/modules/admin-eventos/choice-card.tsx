import { cn } from '@helpers';

interface ChoiceCardProps {
  name: string;
  title: string;
  hint: string;
  checked: boolean;
  onSelect: () => void;
}

/** One option of a radio group shown as a bordered card, with what choosing it means. */
export function ChoiceCard({ name, title, hint, checked, onSelect }: ChoiceCardProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-2 rounded-xl border p-3 focus-within:outline-2 focus-within:outline-primary',
        checked ? 'border-primary bg-primary/5' : 'border-border',
      )}
    >
      <input
        type='radio'
        name={name}
        checked={checked}
        onChange={onSelect}
        className='mt-0.5 size-[18px] flex-none accent-primary [color-scheme:light]'
      />
      <span className='grid gap-0.5'>
        <span className='font-semibold'>{title}</span>
        <span className='text-sm text-muted-foreground'>{hint}</span>
      </span>
    </label>
  );
}
