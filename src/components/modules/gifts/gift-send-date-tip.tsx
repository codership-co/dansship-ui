import { useTranslation } from 'react-i18next';
import { LuInfo } from 'react-icons/lu';

import { Popover, PopoverContent, PopoverTrigger } from '@components/ui';

/** «¿Cuándo se envía el correo?»: only once the payment is approved (ADR-074). */
export function GiftSendDateTip() {
  const { t } = useTranslation();

  return (
    <Popover>
      <PopoverTrigger
        type='button'
        aria-label={t('gifts:sendDate.tipAria')}
        className='grid size-7 cursor-help place-items-center rounded-full text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary'
      >
        <LuInfo className='size-4' aria-hidden />
      </PopoverTrigger>
      <PopoverContent className='w-65 bg-gray-900 p-3 text-[12.5px] leading-[1.45] text-white' side='top'>
        {t('gifts:sendDate.tip')}
      </PopoverContent>
    </Popover>
  );
}
