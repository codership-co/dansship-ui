import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { SectionEmpty, SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { type RentableSpace, RentalSpaces, StudioRentalBookingWizard } from '@components/modules/studio-rental';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { usePromise } from '@hooks';

function StudioRentalBrowsePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [renting, setRenting] = useState<RentableSpace | null>(null);
  const { response, isLoading, error } = usePromise(() => DansshipAPI.studioRental.getSpaces());
  const spaces = response?.data;
  const isEmpty = spaces?.rooms.length === 0 && spaces.space_groups.length === 0;

  return (
    <div className='mx-auto max-w-7xl px-4 pt-28 pb-10'>
      <div className='mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
        <SectionHeading
          className='mb-0'
          title={t('studioRental:browse.title')}
          subtitle={t('studioRental:browse.subtitle')}
        />
        <Button
          type='button'
          color='primary'
          variant='outlined'
          className='min-h-11'
          onClick={() => navigate(PageURLS.studioRentalRequests, { viewTransition: true })}
        >
          {t('studioRental:browse.myRentals')}
        </Button>
      </div>

      {isLoading || (!response && !error) ? (
        <SpinnerLoader message={t('studioRental:browse.loading')} />
      ) : !spaces ? (
        <p role='alert' className='text-sm text-alert-800'>
          {t('studioRental:browse.loadError')}
        </p>
      ) : isEmpty ? (
        <SectionEmpty message={t('studioRental:browse.empty')} />
      ) : (
        <RentalSpaces spaces={spaces} onRent={setRenting} />
      )}

      {renting && spaces ? (
        <StudioRentalBookingWizard space={renting} rules={spaces} isOpen onClose={() => setRenting(null)} />
      ) : null}
    </div>
  );
}

export const SecureStudioRentalBrowsePage = SecurityGuard(StudioRentalBrowsePage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isStudioRentalBrowsePageEnabled],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
