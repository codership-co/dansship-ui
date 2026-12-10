import { Section } from '@components/containers';
import { GuestPaymentResult } from '@components/modules/eventos';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';

/** Public: a guest purchase has no session (ADR-062, addendum 2026-12-09). */
function EventoPagoInvitadoPage() {
  return (
    <Section navbarPadding>
      <GuestPaymentResult />
    </Section>
  );
}

export const SecureEventoPagoInvitadoPage = SecurityGuard(EventoPagoInvitadoPage, {
  featureFlags: [FEATURE_FLAG.areUserPagesEnabled, FEATURE_FLAG.isTalleresPageEnabled],
});
