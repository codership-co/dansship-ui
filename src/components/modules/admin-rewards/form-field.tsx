import { Input, Label } from '@components/ui';

export const isWholeNumber = (value: string, min: number, max: number) =>
  /^\d+$/.test(value.trim()) && Number(value) >= min && Number(value) <= max;

interface FieldProps extends Omit<React.ComponentProps<'input'>, 'onChange'> {
  id: string;
  label: string;
  onChange: (value: string) => void;
}

/** A labelled input of the forms of this module. */
export const Field = ({ id, label, onChange, ...props }: FieldProps) => (
  <div className='grid content-end gap-2'>
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} onChange={event => onChange(event.target.value)} {...props} />
  </div>
);
