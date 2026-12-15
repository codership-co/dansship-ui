import { describe, expect, it } from 'vitest';

import { formatSendHour, formatSendMoment, giftSendState } from './gift-dates';

describe('gift send dates', () => {
  it('formats the send hour in Colombian Spanish', () => {
    expect(formatSendHour(7)).toMatch(/^7:00\sa/);
  });

  it('formats the send day as that calendar day', () => {
    expect(formatSendMoment('2026-12-24', 7)).toMatch(/^24 de diciembre de 2026, 7:00/);
  });
});

describe('giftSendState', () => {
  const today = '2026-12-15';
  const gift = (status: string, email_sent: boolean, scheduled_send_date: string | null) => ({
    status,
    email_sent,
    scheduled_send_date,
  });

  it('says sent once the email went out', () => {
    expect(giftSendState(gift('claimed', true, '2026-12-20'), today)).toBe('sent');
  });

  it('says cancelled for a gift claimed through the QR before its day', () => {
    expect(giftSendState(gift('claimed', false, '2026-12-24'), today)).toBe('cancelled');
  });

  it('keeps a chosen day, today included, as scheduled', () => {
    expect(giftSendState(gift('pending_claim', false, '2026-12-24'), today)).toBe('scheduled');
    expect(giftSendState(gift('pending_payment', false, today), today)).toBe('scheduled');
  });

  it('waits for the payment when there is no day or it passed', () => {
    expect(giftSendState(gift('pending_payment', false, null), today)).toBe('onApproval');
    expect(giftSendState(gift('pending_payment', false, '2026-12-01'), today)).toBe('onApproval');
  });

  it('says soon for a paid gift the job has yet to send', () => {
    expect(giftSendState(gift('pending_claim', false, null), today)).toBe('soon');
  });
});

describe('copy around the send hour', () => {
  it('never ends a sentence with «a. m.» plus a second period', async () => {
    const { default: i18n } = await import('i18next');
    await import('@core/i18n');
    const hour = formatSendHour(7, 'es');
    const moment = formatSendMoment('2026-12-24', 7, 'es');
    const lines = [
      i18n.t('gifts:sendDate.help', { hour, date: '14 de enero de 2027' }),
      i18n.t('gifts:sendDate.dialogBody', { name: 'Ana', hour }),
      i18n.t('gifts:result.goesOutOn', { name: 'Ana', moment }),
      i18n.t('payments:admin.gift.dateHelp', { hour, date: '14 de enero de 2027' }),
    ];

    for (const line of lines) {
      expect(line).toContain('7:00');
      expect(line).not.toContain('..');
    }
  });
});
