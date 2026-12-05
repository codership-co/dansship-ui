import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuDownload } from 'react-icons/lu';
import { toast } from 'sonner';

import { DansshipAPI } from '@core/api';
import { usePromise } from '@hooks';

/** «Números (CSV)» in Inscritos: one row per act, shown when a type of the event allows several acts. */
export function DownloadActsCsv({ eventId, eventSlug }: { eventId: string; eventSlug: string }) {
  const { t } = useTranslation();
  const { response } = usePromise(() => DansshipAPI.participationAdmin.listTypes(eventId), true, [eventId]);
  const [downloading, setDownloading] = useState(false);
  const takesActs = response?.ok ? response.data.some(type => type.allows_multiple_acts) : false;

  if (!takesActs) return null;

  const download = async () => {
    setDownloading(true);
    try {
      await DansshipAPI.participationAdmin.downloadActsCsv(eventId, `numeros-${eventSlug}.csv`);
    } catch {
      toast.error(t('eventos:participation.people.csvFailed'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Button type='button' variant='outlined' color='primary' disabled={downloading} onClick={() => void download()}>
      <LuDownload className='size-4' aria-hidden />
      {t('eventos:participation.acts.csv')}
    </Button>
  );
}
