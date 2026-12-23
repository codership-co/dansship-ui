import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { usePromise } from '../use-promise';

import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError } from '@core/api';

/** Admin-managed class types: they are deactivated, never deleted (ADR-080). */
export const useClassTypes = () => {
  const { t } = useTranslation();
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.inventoryAdmin.getClassTypes());
  const [isSaving, setIsSaving] = useState(false);

  /** Runs a change, tells how it went and reloads the list. */
  const save = useCallback(
    async (change: () => Promise<{ ok: boolean; error?: unknown }>, successKey: string) => {
      setIsSaving(true);

      try {
        const { ok, error } = await change();

        if (!ok) {
          const nameTaken =
            error instanceof DansshipAPIError && error.body.error_code === DANSSHIP_ERROR_CODE.CLASS_TYPE_NAME_TAKEN;

          toast.error(t(nameTaken ? 'inventory:classTypes.nameTaken' : 'inventory:classTypes.saveFailed'));

          return false;
        }

        toast.success(t(successKey));
        await reFetch().catch(() => undefined);

        return true;
      } finally {
        setIsSaving(false);
      }
    },
    [reFetch, t],
  );

  return {
    classTypes: response?.data ?? [],
    isLoading: isLoading && !response,
    hasError: Boolean(response && !response.ok),
    isSaving,
    createClassType: (name: string) =>
      save(() => DansshipAPI.inventoryAdmin.createClassType(name), 'inventory:classTypes.created'),
    renameClassType: (id: string, name: string) =>
      save(() => DansshipAPI.inventoryAdmin.renameClassType(id, name), 'inventory:classTypes.renamed'),
    setClassTypeActive: (id: string, isActive: boolean) =>
      save(
        () => DansshipAPI.inventoryAdmin.setClassTypeActive(id, isActive),
        isActive ? 'inventory:classTypes.reactivated' : 'inventory:classTypes.deactivated',
      ),
  };
};
