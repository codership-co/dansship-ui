import { Button } from 'polpo/components';
import { FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Card, CardContent, CardHeader, CardTitle, Input, Label } from '@components/ui';
import { useClassTypes } from '@hooks';

const NAME_MAX_LENGTH = 50;

type ClassTypesCardProps = Pick<
  ReturnType<typeof useClassTypes>,
  'classTypes' | 'hasError' | 'isSaving' | 'createClassType' | 'renameClassType' | 'setClassTypeActive'
>;

/** Options of the class finder in «Reservar una Clase» (ADR-080), above the class catalog. */
export function ClassTypesCard({
  classTypes,
  hasError,
  isSaving,
  createClassType,
  renameClassType,
  setClassTypeActive,
}: ClassTypesCardProps) {
  const { t } = useTranslation();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();

    if (await createClassType(newName.trim())) setNewName('');
  };

  const handleRename = async (event: FormEvent) => {
    event.preventDefault();

    if (editing && (await renameClassType(editing.id, editing.name.trim()))) setEditing(null);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('inventory:classTypes.title')}</CardTitle>
        <p className='m-0 text-sm text-gray-500'>{t('inventory:classTypes.description')}</p>
      </CardHeader>
      <CardContent className='grid gap-4'>
        {hasError ? (
          <p className='m-0 text-sm text-alert-500'>{t('inventory:classTypes.loadFailed')}</p>
        ) : (
          <ul className='m-0 grid list-none p-0'>
            {classTypes.map(classType => (
              <li key={classType.id} className='border-t border-gray-200 py-2'>
                {editing?.id === classType.id ? (
                  <form onSubmit={handleRename} className='flex flex-wrap items-center gap-2'>
                    <Input
                      autoFocus
                      className='w-auto flex-[1_1_160px]'
                      aria-label={t('inventory:classTypes.name')}
                      maxLength={NAME_MAX_LENGTH}
                      value={editing.name}
                      onChange={event => setEditing({ id: classType.id, name: event.target.value })}
                    />
                    <Button
                      type='submit'
                      color='primary'
                      variant='solid'
                      size='small'
                      disabled={isSaving || !editing.name.trim()}
                    >
                      {t('common:save')}
                    </Button>
                    <Button type='button' color='primary' variant='text' size='small' onClick={() => setEditing(null)}>
                      {t('common:cancel')}
                    </Button>
                  </form>
                ) : (
                  <section className='flex flex-wrap items-center gap-2'>
                    <p className='m-0 grid flex-[1_1_90px] text-sm'>
                      <strong>{classType.name}</strong>
                      <span className='text-gray-500'>
                        {classType.is_active ? t('common:active') : t('common:inactive')}
                      </span>
                    </p>
                    <section className='ml-auto flex items-center gap-2'>
                      <Button
                        type='button'
                        color='primary'
                        variant='outlined'
                        size='small'
                        aria-label={t('inventory:classTypes.editNamed', { name: classType.name })}
                        disabled={isSaving}
                        onClick={() => setEditing({ id: classType.id, name: classType.name })}
                      >
                        {t('common:edit')}
                      </Button>
                      <Button
                        type='button'
                        color='primary'
                        variant='text'
                        size='small'
                        aria-label={t(
                          classType.is_active
                            ? 'inventory:classTypes.deactivateNamed'
                            : 'inventory:classTypes.reactivateNamed',
                          { name: classType.name },
                        )}
                        disabled={isSaving}
                        onClick={() => void setClassTypeActive(classType.id, !classType.is_active)}
                      >
                        {classType.is_active ? t('common:deactivate') : t('common:reactivate')}
                      </Button>
                    </section>
                  </section>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className='m-0 text-sm text-gray-500'>{t('inventory:classTypes.inactiveNote')}</p>
        <form onSubmit={handleCreate} className='flex flex-wrap items-end gap-2'>
          <section className='grid max-w-80 flex-[1_1_220px] gap-2'>
            <Label htmlFor='new-class-type'>{t('inventory:classTypes.new')}</Label>
            <Input
              id='new-class-type'
              maxLength={NAME_MAX_LENGTH}
              value={newName}
              onChange={event => setNewName(event.target.value)}
            />
          </section>
          <Button type='submit' color='primary' variant='outlined' size='small' disabled={isSaving || !newName.trim()}>
            {t('inventory:classTypes.add')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
