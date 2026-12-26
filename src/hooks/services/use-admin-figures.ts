import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { useCallablePromise } from '../use-callable-promise';
import { usePromise } from '../use-promise';

import {
  DansshipAPI,
  FigureAdminCreatePayload,
  type FigureAdminUpdatePayload,
  GetAdminFiguresParams,
  type TFigureId,
} from '@core/api';

export const useAdminFigures = (filters: GetAdminFiguresParams) => {
  const { t } = useTranslation();
  const { response: figures, isLoading } = usePromise(() => DansshipAPI.figuresAdmin.getAdminFigures(filters));

  const { call: createAdminFigurePromise, isLoading: isLoadingCreateAdminFigure } = useCallablePromise(
    (payload: FigureAdminCreatePayload) => DansshipAPI.figuresAdmin.createAdminFigure(payload),
  );
  const { call: updateAdminFigurePromise, isLoading: isLoadingUpdateAdminFigure } = useCallablePromise(
    (id: TFigureId, payload: FigureAdminUpdatePayload) => DansshipAPI.figuresAdmin.updateAdminFigure(id, payload),
  );
  const { call: approveAdminFigurePromise, isLoading: isLoadingApproveAdminFigure } = useCallablePromise(
    (id: TFigureId) => DansshipAPI.figuresAdmin.approveAdminFigure(id),
  );
  const { call: deleteAdminFigurePromise, isLoading: isLoadingDeleteAdminFigure } = useCallablePromise(
    (id: TFigureId) => DansshipAPI.figuresAdmin.deleteAdminFigure(id),
  );
  const {
    call: importAdminFiguresCsvPromise,
    isLoading: isLoadingImportAdminFiguresCsv,
    response: importAdminFiguresCsvData,
  } = useCallablePromise((file: File) => DansshipAPI.figuresAdmin.importAdminFiguresCsv(file));
  const { call: uploadAdminFigureImagePromise, isLoading: isLoadingUploadAdminFigureImage } = useCallablePromise(
    (id: TFigureId, file: File) => DansshipAPI.figuresAdmin.uploadAdminFigureImage(id, file),
  );
  const { call: deleteAdminFigureImagePromise, isLoading: isLoadingDeleteAdminFigureImage } = useCallablePromise(
    (id: TFigureId, fileKey: string) => DansshipAPI.figuresAdmin.deleteAdminFigureImage(id, fileKey),
  );

  const createAdminFigure = useCallback(
    async (payload: FigureAdminCreatePayload) => {
      const { ok, data } = await createAdminFigurePromise(payload);

      if (ok) {
        toast.success(t('admin:figures.createSuccess'));
      } else {
        toast.error(t('admin:figures.errors.create'));
      }

      return data;
    },
    [createAdminFigurePromise, t],
  );

  const updateAdminFigure = useCallback(
    async (id: TFigureId, payload: FigureAdminUpdatePayload) => {
      const { ok, data } = await updateAdminFigurePromise(id, payload);

      if (ok) {
        toast.success(t('admin:figures.updateSuccess'));
      } else {
        toast.error(t('admin:figures.errors.update'));
      }

      return data;
    },
    [updateAdminFigurePromise, t],
  );

  const approveAdminFigure = useCallback(
    async (id: TFigureId) => {
      const { ok, data } = await approveAdminFigurePromise(id);

      if (ok) {
        toast.success(t('admin:figures.approveSuccess'));
      } else {
        toast.error(t('admin:figures.errors.approve'));
      }

      return data;
    },
    [approveAdminFigurePromise, t],
  );

  const deleteAdminFigure = useCallback(
    async (id: TFigureId) => {
      const { ok, data } = await deleteAdminFigurePromise(id);

      if (ok) {
        toast.success(t('admin:figures.deleteSuccess'));
      } else {
        toast.error(t('admin:figures.errors.delete'));
      }

      return data;
    },
    [deleteAdminFigurePromise, t],
  );

  const importAdminFiguresCsv = useCallback(
    async (file: File) => {
      const { ok, data } = await importAdminFiguresCsvPromise(file);

      if (ok) {
        toast.success(
          t('admin:figures.importSuccess', {
            count: data.created,
          }),
        );
      } else {
        toast.error(t('admin:figures.errors.import'));
      }

      return data;
    },
    [importAdminFiguresCsvPromise, t],
  );

  const uploadAdminFigureImage = useCallback(
    async (id: TFigureId, file: File) => {
      const { ok, data } = (await uploadAdminFigureImagePromise(id, file)) ?? {};

      if (ok) {
        toast.success(t('admin:figures.imageUploadSuccess'));
      } else {
        toast.error(t('admin:figures.errors.imageUpload'));
      }

      return data;
    },
    [uploadAdminFigureImagePromise, t],
  );

  const deleteAdminFigureImage = useCallback(
    async (id: TFigureId, fileKey: string) => {
      const { ok, data } = await deleteAdminFigureImagePromise(id, fileKey);

      if (ok) {
        toast.success(t('admin:figures.imageRemoveSuccess'));
      } else {
        toast.error(t('admin:figures.errors.imageRemove'));
      }

      return data;
    },
    [deleteAdminFigureImagePromise, t],
  );

  return {
    figures: figures?.data?.data ?? [],
    total: figures?.data?.total ?? 0,
    isLoading,
    createFigure: createAdminFigure,
    updateFigure: updateAdminFigure,
    approveFigure: approveAdminFigure,
    deleteFigure: deleteAdminFigure,
    importFiguresCsv: importAdminFiguresCsv,
    uploadFigureImage: uploadAdminFigureImage,
    removeFigureImage: deleteAdminFigureImage,
    importResult: importAdminFiguresCsvData?.data ?? null,
    isCreating: isLoadingCreateAdminFigure,
    isUpdating: isLoadingUpdateAdminFigure,
    isApproving: isLoadingApproveAdminFigure,
    isDeleting: isLoadingDeleteAdminFigure,
    isImporting: isLoadingImportAdminFiguresCsv,
    isUploadingImage: isLoadingUploadAdminFigureImage,
    isRemovingImage: isLoadingDeleteAdminFigureImage,
  };
};
