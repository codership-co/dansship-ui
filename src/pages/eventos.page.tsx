import { useTranslation } from 'react-i18next';

import { Section, SectionHeading } from '@components/containers';
import { EventosSection } from '@components/modules/eventos';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';

function EventosPage() {
  const { t } = useTranslation();

  return (
    <Section navbarPadding>
      <SectionHeading title={t('eventos:list.title')} subtitle={t('eventos:list.subtitle')} />
      <EventosSection section='upcoming' />
      <EventosSection section='past' />
    </Section>
  );
}

export const SecureEventosPage = SecurityGuard(EventosPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isTalleresPageEnabled],
});
