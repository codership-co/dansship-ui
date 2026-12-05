import { type Control, type FieldValues, type Path } from 'react-hook-form';

import { type FormItem } from './form-items';

export function FieldError({ message }: { message?: string }) {
  return message ? <small className='text-alert-600'>{message}</small> : null;
}

export function FieldHint({ children }: { children?: React.ReactNode }) {
  // Help texts keep the line breaks the admin typed.
  return children ? <small className='text-xs whitespace-pre-line text-muted-foreground'>{children}</small> : null;
}

export interface AnswerInputProps<T extends FieldValues = FieldValues> {
  control: Control<T>;
  /** The form path of this item's answer, e.g. `answers.music`. */
  name: Path<T>;
  item: FormItem;
}

/**
 * The input's DOM id, unique per answer path: `answers.music` → `answer-music` (as before); an answer inside a
 * list, e.g. `acts.1.answers.music`, gets its own id so each label points at its own input.
 */
export function answerInputId(name: string): string {
  return `answer-${name.replace(/^answers\./, '').replace(/\./g, '-')}`;
}
