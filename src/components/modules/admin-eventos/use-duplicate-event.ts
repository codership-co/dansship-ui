import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import { DansshipAPI, participationErrorMessage } from '@core/api';
import { PageURLS } from '@core/constants';

/** Duplicates a configured event into an undated draft and opens it. */
export function useDuplicateEvent() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  const duplicate = async (sourceId: string) => {
    setDuplicatingId(sourceId);
    try {
      const { ok, data, error } = await DansshipAPI.eventosAdmin.duplicate(sourceId);

      if (!ok || !data) {
        toast.error(participationErrorMessage(error, t, 'eventos:info.duplicateFailed'));

        return;
      }

      toast.success(t('eventos:info.duplicated'));
      navigate(PageURLS.admin.eventoEdit(data.id), { viewTransition: true });
    } finally {
      setDuplicatingId(null);
    }
  };

  return { duplicate, duplicatingId };
}
