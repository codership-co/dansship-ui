import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronDown, LuChevronRight, LuSearch } from 'react-icons/lu';

import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@components/ui';
import {
  type ClassFinderFilter,
  type ClassFinderSelection,
  type LabeledFinderGroup,
  cn,
  formatColombiaTime,
  toColombiaDateKey,
  toFinderSlug,
} from '@helpers';
import { useDateLocale } from '@hooks';

interface ClassFinderFieldProps {
  groups: Array<LabeledFinderGroup>;
  filter: ClassFinderFilter | null;
  selection: ClassFinderSelection | null;
  onSelect: (filter: ClassFinderFilter | null) => void;
}

const OPTION_CLASS_NAME =
  'flex w-full min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-secondary bg-white px-4 py-3 text-left outline-primary focus-visible:outline-2 focus-visible:outline-offset-2 aria-pressed:border-primary aria-pressed:bg-primary/10';

/** «¿Qué clase buscas?»: one button that opens every class, by type (ADR-080). */
export function ClassFinderField({ groups, filter, selection, onSelect }: ClassFinderFieldProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const [isOpen, setIsOpen] = useState(false);

  const select = (next: ClassFinderFilter | null) => {
    setIsOpen(false);
    onSelect(next);
  };

  const nextDateText = (startTime: string | null) => {
    if (!startTime) return t('classes:finder.noDates');

    const day = toColombiaDateKey(startTime);

    return t('classes:finder.next', {
      day:
        day === toColombiaDateKey(new Date())
          ? t('classes:finder.today')
          : format(parseISO(day), 'EEE d MMM', { locale }),
      time: formatColombiaTime(startTime),
    });
  };

  const isPicked = (kind: ClassFinderFilter['kind'], name: string) =>
    Boolean(selection) && filter?.kind === kind && filter.slug === toFinderSlug(name);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <button
          type='button'
          className='flex w-full max-w-lg min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-primary bg-white px-4 py-2 text-left font-semibold outline-primary focus-visible:outline-2 focus-visible:outline-offset-2'
        >
          <LuSearch className='size-5 shrink-0 text-primary' aria-hidden />
          <span className='min-w-0 flex-1'>
            {selection
              ? selection.kind === 'type'
                ? t('classes:finder.allOf', { type: selection.name })
                : selection.name
              : t('classes:finder.title')}
          </span>
          <LuChevronDown className='size-5 shrink-0 text-primary' aria-hidden />
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className={cn(
          'top-auto bottom-0 left-0 flex max-h-[85dvh] max-w-none translate-x-0 translate-y-0 flex-col gap-0 border-0 rounded-t-2xl rounded-b-none p-0',
          'sm:top-[50%] sm:bottom-auto sm:left-[50%] sm:max-w-xl sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl',
        )}
      >
        <header className='flex items-center justify-between gap-4 px-4 py-3'>
          <DialogTitle className='m-0 text-primary'>{t('classes:finder.title')}</DialogTitle>
          <DialogClose asChild>
            <Button type='button' color='primary' variant='text' size='small' className='min-h-11'>
              {t('common:close')}
            </Button>
          </DialogClose>
        </header>
        <section className='grid auto-rows-max gap-6 overflow-y-auto px-4 pt-1 pb-8'>
          <button type='button' className={OPTION_CLASS_NAME} aria-pressed={!selection} onClick={() => select(null)}>
            <span className='min-w-0 flex-1 font-semibold'>
              {t('classes:finder.all')}
              <small className='m-0 block font-normal'>{t('classes:finder.allDescription')}</small>
            </span>
          </button>
          {groups.map(group => (
            <section key={group.id ?? 'other'} className='grid gap-2'>
              <header className='flex min-h-11 items-center justify-between gap-4'>
                <h4 className='m-0 text-primary'>{group.name}</h4>
                {group.classes.length > 1 && (
                  <Button
                    type='button'
                    color='primary'
                    variant='text'
                    size='small'
                    className='min-h-11 shrink-0'
                    aria-label={t('classes:finder.seeAllOf', { type: group.name })}
                    aria-pressed={isPicked('type', group.name)}
                    onClick={() => select({ kind: 'type', slug: toFinderSlug(group.name) })}
                  >
                    {t('classes:finder.seeAll')}
                  </Button>
                )}
              </header>
              {group.classes.map(item => (
                <button
                  key={item.id}
                  type='button'
                  className={OPTION_CLASS_NAME}
                  aria-pressed={isPicked('class', item.name)}
                  onClick={() => select({ kind: 'class', slug: toFinderSlug(item.name) })}
                >
                  <span className='min-w-0 flex-1 font-semibold'>
                    {item.name}
                    <small className='m-0 block font-normal'>{nextDateText(item.next_start_time)}</small>
                  </span>
                  <LuChevronRight className='size-5 shrink-0 text-primary' aria-hidden />
                </button>
              ))}
            </section>
          ))}
        </section>
      </DialogContent>
    </Dialog>
  );
}
