import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { IdentityCheck } from './identity-match-notice';

import {
  SimpleRegistrationDialog,
  type SimpleRegistrationOutcome,
} from '@components/modules/eventos/simple-registration-dialog';
import { useOrPermissions } from '@contexts';
import { DansshipAPI, type PersonSearchResult, type SimplePersonInput } from '@core/api';
import { PERMISSION } from '@core/permissions';

interface CreatePersonActionProps {
  /** What the account is for: it changes the help shown when the email already has one. */
  subject: 'event' | 'class' | 'income';
  onCreated: (person: PersonSearchResult) => void;
}

/** Creates the person with a simple registration when they have no account yet, then selects them. */
export function CreatePersonAction({ subject, onCreated }: CreatePersonActionProps) {
  const { t } = useTranslation('assisted');
  const canRegister = useOrPermissions([PERMISSION.SIMPLE_ACCOUNT_REGISTER]);
  const [isOpen, setIsOpen] = useState(false);

  if (!canRegister) {
    return null;
  }

  const register = async (person: SimplePersonInput): Promise<SimpleRegistrationOutcome> => {
    const { ok, data } = await DansshipAPI.assistedAdmin.registerSimpleAccount(person);

    if (!ok || !data) {
      toast.error(t('event.createPersonFailed'));

      return 'failed';
    }

    if (!data.created) {
      toast.info(t('event.createPersonExisting'));
    }

    onCreated({
      id: data.user_id,
      full_name: data.full_name,
      email: data.email,
    });

    return 'created';
  };

  return (
    <>
      <div>
        <Button
          type='button'
          color='primary'
          variant='text'
          size='small'
          className='px-0'
          onClick={() => setIsOpen(true)}
        >
          {t('event.createPerson')}
        </Button>
      </div>
      <SimpleRegistrationDialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={t('event.createPersonTitle')}
        description={t('event.createPersonHelp')}
        submitLabel={t('event.createPersonSubmit')}
        termsI18nKey='assisted:event.createPersonTerms'
        onSubmit={register}
        renderIdentityCheck={({ email }, { close, setSubmitBlocked }) => (
          <IdentityCheck
            email={email}
            subject={subject}
            onBlockedChange={setSubmitBlocked}
            onUseAccount={account => {
              onCreated({
                id: account.user_id,
                full_name: account.full_name,
                email: account.email,
              });
              close();
            }}
          />
        )}
      />
    </>
  );
}
