import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DatePicker } from './date-picker';

import i18n from '@core/i18n';

describe('DatePicker', () => {
  afterEach(async () => {
    cleanup();
    await i18n.changeLanguage('es');
  });

  it.each(['es', 'es-CO'])('shows the date and the calendar in Spanish for %s', async language => {
    await i18n.changeLanguage(language);
    render(<DatePicker date={new Date(2026, 11, 15)} dateFormat='d MMM yyyy' onDateChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: '15 dic 2026' }));

    expect(await screen.findByRole('option', { name: 'diciembre' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ir al mes anterior' })).toBeTruthy();
    expect(screen.getByText('lu')).toBeTruthy();
  });
});
