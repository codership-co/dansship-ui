import { Button } from 'polpo/components';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import { ConfirmDialog } from '@components/modals';
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import {
  AdminFigure,
  FigureAdminCreatePayload,
  FigureAdminStatusFilter,
  FigureAdminUpdatePayload,
  PaymentProofContentTypesList,
} from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { useAdminFigures } from '@hooks';

type FigureFormState = {
  name: string;
  description: string;
  difficulty: 'basic' | 'intermediate' | 'intermediate-advance' | 'advance';
  type: 'spins' | 'climbs' | 'inverts' | 'flexibility' | 'strength';
  ipsf_code: string;
  aliases: string;
  prerequisites_ids: Array<number>;
};

const EMPTY_FORM: FigureFormState = {
  name: '',
  description: '',
  difficulty: 'basic',
  type: 'spins',
  ipsf_code: '',
  aliases: '',
  prerequisites_ids: [],
};

function AdminFiguresPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<FigureAdminStatusFilter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingFigure, setEditingFigure] = useState<AdminFigure | null>(null);
  const [figureToDelete, setFigureToDelete] = useState<AdminFigure | null>(null);
  const [formState, setFormState] = useState<FigureFormState>(EMPTY_FORM);
  const [prerequisitesDirty, setPrerequisitesDirty] = useState(false);
  const [prerequisiteSearch, setPrerequisiteSearch] = useState('');
  const [csvFile, setCsvFile] = useState<File | null>(null);

  const activeTab = useMemo(() => {
    return searchParams.get('tab') === 'bulk' ? 'bulk' : 'crud';
  }, [searchParams]);

  const {
    figures,
    total,
    isLoading,
    createFigure,
    updateFigure,
    approveFigure,
    deleteFigure,
    importFiguresCsv,
    uploadFigureImage,
    removeFigureImage,
    importResult,
    isCreating,
    isUpdating,
    isApproving,
    isDeleting,
    isImporting,
    isUploadingImage,
    isRemovingImage,
  } = useAdminFigures({
    status: statusFilter,
    sortBy: 'updated_at',
    order: 'desc',
    limit: 100,
    offset: 0,
  });

  const isSubmitting = isCreating || isUpdating || isApproving || isDeleting;

  const prerequisiteOptions = useMemo(() => {
    return figures.filter(figure => figure.id !== editingFigure?.id);
  }, [figures, editingFigure?.id]);

  const filteredPrerequisiteOptions = useMemo(() => {
    const searchTerm = prerequisiteSearch.trim().toLowerCase();

    if (!searchTerm) {
      return prerequisiteOptions;
    }

    return prerequisiteOptions.filter(figure => {
      const nameMatch = figure.name.toLowerCase().includes(searchTerm);
      const ipsfMatch = (figure.ipsf_code ?? '').toLowerCase().includes(searchTerm);

      return nameMatch || ipsfMatch;
    });
  }, [prerequisiteOptions, prerequisiteSearch]);

  const resetForm = () => {
    setEditingFigure(null);
    setFormState(EMPTY_FORM);
    setPrerequisitesDirty(false);
    setPrerequisiteSearch('');
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (figure: AdminFigure) => {
    setEditingFigure(figure);
    setFormState({
      name: figure.name,
      description: figure.description ?? '',
      difficulty: figure.difficulty,
      type: figure.type,
      ipsf_code: figure.ipsf_code ?? '',
      aliases: figure.aliases ?? '',
      prerequisites_ids: figure.prerequisites_ids ?? [],
    });
    setPrerequisitesDirty(false);
    setPrerequisiteSearch('');
    setFormOpen(true);
  };

  const togglePrerequisite = (figureId: number, checked: boolean) => {
    setPrerequisitesDirty(true);
    setFormState(prev => {
      const next = new Set(prev.prerequisites_ids);

      if (checked) {
        next.add(figureId);
      } else {
        next.delete(figureId);
      }

      return {
        ...prev,
        prerequisites_ids: [...next],
      };
    });
  };

  const handleSubmit = async () => {
    const basePayload = {
      name: formState.name.trim(),
      description: formState.description.trim() || null,
      difficulty: formState.difficulty,
      type: formState.type,
      ipsf_code: formState.ipsf_code.trim() || null,
      aliases: formState.aliases.trim(),
    };

    if (editingFigure) {
      const payload: FigureAdminUpdatePayload = {
        ...basePayload,
        ...(prerequisitesDirty ? { prerequisites_ids: formState.prerequisites_ids } : {}),
      };
      await updateFigure(editingFigure.id, payload);
    } else {
      const payload: FigureAdminCreatePayload = {
        ...basePayload,
        prerequisites_ids: formState.prerequisites_ids,
        status: 'draft',
      };
      await createFigure(payload);
    }

    setFormOpen(false);
    resetForm();
  };

  const handleApprove = async (figure: AdminFigure) => {
    await approveFigure(figure.id);
  };

  const handleDelete = (figure: AdminFigure) => {
    setFigureToDelete(figure);
  };

  const handleConfirmDelete = async () => {
    if (!figureToDelete) {
      return;
    }

    await deleteFigure(figureToDelete.id);
    setFigureToDelete(null);
  };

  const handleImport = async () => {
    if (!csvFile) {
      return;
    }

    await importFiguresCsv(csvFile);
  };

  const handleImageUpload = async (file: File) => {
    if (!editingFigure) {
      return;
    }

    const updated = await uploadFigureImage(editingFigure.id, file);

    if (updated) {
      setEditingFigure(updated);
    }
  };

  const handleImageRemove = async (fileKey: string) => {
    if (!editingFigure) {
      return;
    }

    const updated = await removeFigureImage(editingFigure.id, fileKey);

    if (updated) {
      setEditingFigure(updated);
    }
  };

  return (
    <div className='mx-auto max-w-7xl px-4 py-8 pt-20'>
      <SectionHeading title={t('admin:figures.title')} subtitle={t('admin:figures.subtitle')} />

      <Tabs
        value={activeTab}
        onValueChange={value => {
          setSearchParams(previous => {
            const next = new URLSearchParams(previous);

            if (value === 'bulk') {
              next.set('tab', 'bulk');
            } else {
              next.delete('tab');
            }

            return next;
          });
        }}
      >
        <TabsList className='mb-4 border border-gray-200 bg-white shadow-sm'>
          <TabsTrigger value='crud'>{t('admin:figures.tabs.crud')}</TabsTrigger>
          <TabsTrigger value='bulk'>{t('admin:figures.tabs.bulk')}</TabsTrigger>
        </TabsList>

        <TabsContent value='crud' className='rounded-lg border border-gray-100 bg-white p-6 shadow-sm'>
          <div className='mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
            <div>
              <p className='mb-2 text-sm text-gray-600'>{t('admin:figures.filters.status')}</p>
              <Select value={statusFilter} onValueChange={value => setStatusFilter(value as FigureAdminStatusFilter)}>
                <SelectTrigger className='w-55'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='all'>{t('common:all')}</SelectItem>
                  <SelectItem value='draft'>{t('admin:figures.status.draft')}</SelectItem>
                  <SelectItem value='approved'>{t('admin:figures.status.approved')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button color='primary' variant='solid' onClick={openCreate}>
              {t('admin:figures.actions.create')}
            </Button>
          </div>

          <div className='mb-3 text-sm text-gray-600'>{t('admin:figures.total', { count: total })}</div>

          <div className='rounded-md border'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin:figures.table.name')}</TableHead>
                  <TableHead>{t('admin:figures.table.status')}</TableHead>
                  <TableHead>{t('admin:figures.table.difficulty')}</TableHead>
                  <TableHead>{t('admin:figures.table.type')}</TableHead>
                  <TableHead>{t('admin:figures.table.ipsf')}</TableHead>
                  <TableHead className='text-right'>{t('common:actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className='py-8 text-center text-gray-500'>
                      {t('common:loading')}
                    </TableCell>
                  </TableRow>
                ) : figures.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='py-8 text-center text-gray-500'>
                      {t('common:noData')}
                    </TableCell>
                  </TableRow>
                ) : (
                  figures.map(figure => (
                    <TableRow key={figure.id}>
                      <TableCell className='font-medium'>{figure.name}</TableCell>
                      <TableCell>
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            figure.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {figure.status === 'approved'
                            ? t('admin:figures.status.approved')
                            : t('admin:figures.status.draft')}
                        </span>
                      </TableCell>
                      <TableCell>{t(`difficulty:${figure.difficulty}`)}</TableCell>
                      <TableCell>{t(`figureTypes:${figure.type}`)}</TableCell>
                      <TableCell>{figure.ipsf_code ?? '-'}</TableCell>
                      <TableCell>
                        <div className='flex justify-end gap-2'>
                          <Button color='primary' variant='outlined' size='small' onClick={() => openEdit(figure)}>
                            {t('common:edit')}
                          </Button>
                          {figure.status === 'draft' ? (
                            <Button
                              color='secondary'
                              variant='solid'
                              size='small'
                              onClick={() => handleApprove(figure)}
                              disabled={isApproving}
                            >
                              {t('admin:figures.actions.approve')}
                            </Button>
                          ) : null}
                          <Button
                            color='alert'
                            variant='solid'
                            size='small'
                            onClick={() => handleDelete(figure)}
                            disabled={isDeleting}
                          >
                            {t('common:delete')}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value='bulk' className='rounded-lg border border-gray-100 bg-white p-6 shadow-sm'>
          <div className='space-y-4'>
            <div className='space-y-2'>
              <Label htmlFor='figures-csv-upload'>{t('admin:figures.bulk.fileLabel')}</Label>
              <Input
                id='figures-csv-upload'
                type='file'
                accept='.csv,text/csv'
                onChange={event => {
                  setCsvFile(event.target.files?.[0] ?? null);
                }}
              />
            </div>

            <Button color='primary' variant='solid' onClick={handleImport} disabled={!csvFile || isImporting}>
              {isImporting ? t('admin:figures.bulk.importing') : t('admin:figures.bulk.importAction')}
            </Button>

            {importResult ? (
              <div className='space-y-3'>
                <div className='rounded-md border bg-gray-50 p-3 text-sm'>
                  <p>
                    {t('admin:figures.bulk.summary', {
                      rows: importResult.total_rows,
                      created: importResult.created,
                      skipped: importResult.skipped,
                    })}
                  </p>
                </div>

                <div className='rounded-md border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('admin:figures.bulk.errors.row')}</TableHead>
                        <TableHead>{t('admin:figures.bulk.errors.id')}</TableHead>
                        <TableHead>{t('admin:figures.bulk.errors.name')}</TableHead>
                        <TableHead>{t('admin:figures.bulk.errors.reason')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importResult.errors.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className='py-6 text-center text-gray-500'>
                            {t('admin:figures.bulk.noErrors')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        importResult.errors.map(rowError => (
                          <TableRow key={`${rowError.row_number}-${rowError.figure_id ?? 'na'}`}>
                            <TableCell>{rowError.row_number}</TableCell>
                            <TableCell>{rowError.figure_id ?? '-'}</TableCell>
                            <TableCell>{rowError.name ?? '-'}</TableCell>
                            <TableCell>{rowError.reason}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : null}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog
        open={formOpen}
        onOpenChange={open => {
          setFormOpen(open);

          if (!open) {
            resetForm();
          }
        }}
      >
        <DialogContent className='flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden p-0'>
          <DialogHeader className='border-b px-6 py-4'>
            <DialogTitle>
              {editingFigure ? t('admin:figures.form.editTitle') : t('admin:figures.form.createTitle')}
            </DialogTitle>
            <DialogDescription className='sr-only'>{t('admin:figures.form.dialogDescription')}</DialogDescription>
          </DialogHeader>

          <div className='flex-1 overflow-y-auto px-6 py-4'>
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
              <div className='space-y-2 md:col-span-2'>
                <Label htmlFor='figure-name'>{t('admin:figures.form.name')}</Label>
                <Input
                  id='figure-name'
                  value={formState.name}
                  onChange={event => setFormState(prev => ({ ...prev, name: event.target.value }))}
                />
              </div>

              <div className='space-y-2 md:col-span-2'>
                <Label htmlFor='figure-description'>{t('admin:figures.form.description')}</Label>
                <Textarea
                  id='figure-description'
                  rows={4}
                  value={formState.description}
                  onChange={event => setFormState(prev => ({ ...prev, description: event.target.value }))}
                />
              </div>

              <div className='space-y-2'>
                <Label>{t('admin:figures.form.difficulty')}</Label>
                <Select
                  value={formState.difficulty}
                  onValueChange={value =>
                    setFormState(prev => ({
                      ...prev,
                      difficulty: value as FigureFormState['difficulty'],
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='basic'>{t('difficulty:basic')}</SelectItem>
                    <SelectItem value='intermediate'>{t('difficulty:intermediate')}</SelectItem>
                    <SelectItem value='intermediate-advance'>{t('difficulty:intermediate-advance')}</SelectItem>
                    <SelectItem value='advance'>{t('difficulty:advance')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-2'>
                <Label>{t('admin:figures.form.type')}</Label>
                <Select
                  value={formState.type}
                  onValueChange={value =>
                    setFormState(prev => ({
                      ...prev,
                      type: value as FigureFormState['type'],
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='spins'>{t('figureTypes:spins')}</SelectItem>
                    <SelectItem value='climbs'>{t('figureTypes:climbs')}</SelectItem>
                    <SelectItem value='inverts'>{t('figureTypes:inverts')}</SelectItem>
                    <SelectItem value='flexibility'>{t('figureTypes:flexibility')}</SelectItem>
                    <SelectItem value='strength'>{t('figureTypes:strength')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className='space-y-2'>
                <Label htmlFor='figure-ipsf'>{t('admin:figures.form.ipsf')}</Label>
                <Input
                  id='figure-ipsf'
                  value={formState.ipsf_code}
                  onChange={event => setFormState(prev => ({ ...prev, ipsf_code: event.target.value }))}
                />
              </div>

              <div className='space-y-2'>
                <Label htmlFor='figure-aliases'>{t('admin:figures.form.aliases')}</Label>
                <Input
                  id='figure-aliases'
                  value={formState.aliases}
                  onChange={event => setFormState(prev => ({ ...prev, aliases: event.target.value }))}
                />
              </div>

              <div className='space-y-2 md:col-span-2'>
                <Label>{t('admin:figures.form.images')}</Label>
                {editingFigure ? (
                  <>
                    <p className='text-xs text-gray-500'>{t('admin:figures.form.imagesHelp')}</p>
                    <Input
                      type='file'
                      accept={PaymentProofContentTypesList.join(',')}
                      disabled={isUploadingImage || isRemovingImage}
                      onChange={event => {
                        const file = event.target.files?.[0];

                        if (!file) {
                          return;
                        }

                        void handleImageUpload(file).finally(() => {
                          event.target.value = '';
                        });
                      }}
                    />
                    <div className='grid grid-cols-2 gap-3 md:grid-cols-3'>
                      {(editingFigure.images && editingFigure.images.length > 0
                        ? editingFigure.images
                        : editingFigure.image_url
                          ? [
                              {
                                id: -1,
                                file_key: editingFigure.image_url,
                                url: editingFigure.image_url,
                                created_at: '',
                              },
                            ]
                          : []
                      ).map(image => (
                        <div key={`${image.id}-${image.file_key}`} className='space-y-2 rounded-md border p-2'>
                          <img
                            src={image.url}
                            alt={t('admin:figures.form.imageAlt')}
                            className='h-28 w-full rounded object-cover'
                          />
                          <Button
                            color='alert'
                            variant='solid'
                            size='small'
                            type='button'
                            className='w-full'
                            disabled={isRemovingImage}
                            onClick={() => {
                              void handleImageRemove(image.file_key);
                            }}
                          >
                            {t('admin:figures.form.removeImage')}
                          </Button>
                        </div>
                      ))}
                      {!editingFigure.images?.length && !editingFigure.image_url ? (
                        <div className='col-span-full rounded-md border border-dashed p-3 text-sm text-gray-500'>
                          {t('admin:figures.form.noImages')}
                        </div>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <p className='text-xs text-gray-500'>{t('admin:figures.form.imagesCreateHint')}</p>
                )}
              </div>

              <div className='space-y-2 md:col-span-2'>
                <Label>{t('admin:figures.form.prerequisites')}</Label>
                <p className='text-xs text-gray-500'>{t('admin:figures.form.prerequisitesHelp')}</p>
                <Input
                  id='figure-prerequisites-search'
                  value={prerequisiteSearch}
                  onChange={event => setPrerequisiteSearch(event.target.value)}
                  placeholder={t('admin:figures.form.prerequisitesSearchPlaceholder')}
                />
                <div className='max-h-44 space-y-2 overflow-y-auto rounded-md border px-3 py-2'>
                  {prerequisiteOptions.length === 0 ? (
                    <p className='text-sm text-gray-500'>{t('admin:figures.form.noPrerequisitesOptions')}</p>
                  ) : filteredPrerequisiteOptions.length === 0 ? (
                    <p className='text-sm text-gray-500'>{t('admin:figures.form.noPrerequisitesMatches')}</p>
                  ) : (
                    filteredPrerequisiteOptions.map(figure => {
                      const checked = formState.prerequisites_ids.includes(figure.id);

                      return (
                        <label
                          key={figure.id}
                          htmlFor={`figure-prerequisite-${figure.id}`}
                          className='flex cursor-pointer items-center justify-between gap-3 rounded-sm px-1 py-1 hover:bg-gray-50'
                        >
                          <span className='min-w-0 text-sm text-gray-800'>{figure.name}</span>
                          <div className='flex items-center gap-3'>
                            <span className='text-xs text-gray-500'>{figure.ipsf_code ?? '-'}</span>
                            <Checkbox
                              id={`figure-prerequisite-${figure.id}`}
                              checked={checked}
                              onCheckedChange={value => togglePrerequisite(figure.id, value === true)}
                            />
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
                {editingFigure && !prerequisitesDirty ? (
                  <p className='text-xs text-gray-500'>{t('admin:figures.form.prerequisitesEditHint')}</p>
                ) : null}
              </div>
            </div>
          </div>

          <div className='border-t px-6 py-4'>
            <div className='flex justify-end gap-2'>
              <Button
                color='primary'
                variant='outlined'
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
              >
                {t('common:cancel')}
              </Button>
              <Button
                color='primary'
                variant='solid'
                onClick={handleSubmit}
                disabled={isSubmitting || !formState.name.trim()}
              >
                {editingFigure ? t('common:save') : t('admin:figures.form.create')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(figureToDelete)}
        onOpenChange={open => {
          if (!open) {
            setFigureToDelete(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        title={t('admin:figures.deleteTitle')}
        description={t('admin:figures.confirmDelete', {
          name: figureToDelete?.name ?? '',
        })}
        confirmLabel={t('common:delete')}
        cancelLabel={t('common:cancel')}
        confirmVariant='destructive'
        isLoading={isDeleting}
      />
    </div>
  );
}

export const SecureAdminFiguresPage = SecurityGuard(AdminFiguresPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.figures,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
