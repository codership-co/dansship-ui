import { useTranslation } from 'react-i18next';

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { classLevelLabelKey } from '@helpers';

import type { RosterStudent } from '@core/api';

export interface RosterPerson {
  id: string;
  name: string;
  email: string;
  /** Extra line under the email, such as the guardian of a minor. */
  note?: string | null;
  level: RosterStudent['class_level'];
  moment: string;
}

interface RosterPeopleSectionProps {
  title: string;
  description: string;
  /** What the date means: the column on a computer, the label of the date on a phone. */
  momentLabel: string;
  people: Array<RosterPerson>;
}

/** People around a class who hold no seat in it. Renders nothing when there is nobody. */
export function RosterPeopleSection({ title, description, momentLabel, people }: RosterPeopleSectionProps) {
  const { t } = useTranslation();
  const levelLabel = (person: RosterPerson) => t(classLevelLabelKey(person.level) ?? 'admin:roster.noLevel');

  if (people.length === 0) {
    return null;
  }

  return (
    <section className='grid grid-cols-1 gap-3 border-t border-border pt-6' aria-label={title}>
      <div className='grid gap-1'>
        <h5 className='text-sm font-semibold'>{title}</h5>
        <p className='m-0 text-sm text-muted-foreground'>{description}</p>
      </div>
      <div className='space-y-3 lg:hidden'>
        {people.map(person => (
          <article key={person.id} className='grid gap-1 rounded-xl border border-gray-200 bg-white p-4 text-sm'>
            <p className='m-0 text-base font-semibold break-words text-gray-900'>{person.name}</p>
            <p className='m-0 break-words text-gray-500'>{person.email}</p>
            {person.note ? <p className='m-0 text-gray-500'>{person.note}</p> : null}
            <p className='m-0 text-gray-500'>{levelLabel(person)}</p>
            <p className='m-0 text-gray-500'>
              {momentLabel}: {person.moment}
            </p>
          </article>
        ))}
      </div>
      <div className='hidden rounded-md border bg-white lg:block'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('admin:roster.studentName')}</TableHead>
              <TableHead>{t('common:level')}</TableHead>
              <TableHead>{momentLabel}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map(person => (
              <TableRow key={person.id}>
                <TableCell>
                  <span className='font-medium'>{person.name}</span>
                  <span className='block text-muted-foreground'>{person.email}</span>
                  {person.note ? <span className='block text-xs text-muted-foreground'>{person.note}</span> : null}
                </TableCell>
                <TableCell>{levelLabel(person)}</TableCell>
                <TableCell>{person.moment}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
