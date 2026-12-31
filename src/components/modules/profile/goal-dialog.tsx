import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ProfileDialog } from './profile-dialog';

import { GoalField } from '@components/form-fields';
import { type GoalPayload } from '@core/api';
import { isGoalIncomplete } from '@helpers';

interface GoalDialogProps {
  goal: GoalPayload | null;
  isSaving: boolean;
  /** Resolves to whether it was saved. */
  onSave: (goal: GoalPayload) => Promise<boolean>;
  onClose: () => void;
}

export function GoalDialog({ goal, isSaving, onSave, onClose }: GoalDialogProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(goal);

  return (
    <ProfileDialog title={t('profile:goal.title')} description={t('profile:goal.subtitle')} onClose={onClose}>
      <form
        className='grid gap-6'
        onSubmit={event => {
          event.preventDefault();

          if (draft) void onSave(draft).then(saved => saved && onClose());
        }}
      >
        <GoalField label={t('profile:goal.question')} value={draft} onChange={setDraft} />
        <Button
          type='submit'
          color='primary'
          fullWidth
          isLoading={isSaving}
          disabled={isSaving || !draft || isGoalIncomplete(draft)}
        >
          {t('common:save')}
        </Button>
      </form>
    </ProfileDialog>
  );
}
