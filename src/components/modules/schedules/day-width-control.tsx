import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

export const DEFAULT_DAY_WIDTH = 150;
const MAX_DAY_WIDTH = 280;
const STEP = 20;

interface DayWidthControlProps {
  width: number;
  onChange: (width: number) => void;
}

/** «Ancho del día» of the week grid. */
export function DayWidthControl({ width, onChange }: DayWidthControlProps) {
  const { t } = useTranslation();

  return (
    <div className='flex items-center gap-2'>
      <span className='text-xs font-medium text-gray-600'>{t('schedules:dayWidth')}</span>
      <Button
        color='primary'
        variant='outlined'
        size='small'
        type='button'
        aria-label={t('schedules:narrowerDay')}
        onClick={() => onChange(Math.max(DEFAULT_DAY_WIDTH, width - STEP))}
      >
        -
      </Button>
      <span className='w-14 text-center text-xs text-gray-700'>{width}px</span>
      <Button
        color='primary'
        variant='outlined'
        size='small'
        type='button'
        aria-label={t('schedules:widerDay')}
        onClick={() => onChange(Math.min(MAX_DAY_WIDTH, width + STEP))}
      >
        +
      </Button>
    </div>
  );
}
