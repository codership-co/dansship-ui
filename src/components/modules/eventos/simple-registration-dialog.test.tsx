import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { SimpleRegistrationDialog, type SimpleRegistrationOutcome } from './simple-registration-dialog';

import { LEGAL_DOCUMENTS } from '@core/constants';
import '@core/i18n';

function renderDialog(onSubmit: () => Promise<SimpleRegistrationOutcome>) {
  render(
    <SimpleRegistrationDialog
      open
      onOpenChange={() => undefined}
      title='Inscríbete al evento'
      description='Solo necesitamos tres datos.'
      submitLabel='Continuar al pago'
      termsI18nKey='assisted:event.createPersonTerms'
      existsNotice={<p>Ya tienes una cuenta</p>}
      onSubmit={onSubmit}
    />,
  );
}

function fillIn() {
  fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Sofía Herrera' } });
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'sofia@example.com' } });
}

function acceptTerms() {
  fireEvent.click(screen.getByLabelText(/La persona acepta los términos/));
}

describe('SimpleRegistrationDialog', () => {
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(cleanup);

  it('links the terms and the data policy to their documents', () => {
    renderDialog(vi.fn());

    const terms = screen.getByRole('link', { name: 'términos' });
    const privacy = screen.getByRole('link', { name: 'política de tratamiento de datos' });

    expect(terms).toHaveAttribute('href', LEGAL_DOCUMENTS.termsOfService);
    expect(terms).toHaveAttribute('target', '_blank');
    expect(privacy).toHaveAttribute('href', LEGAL_DOCUMENTS.privacyPolicy);
    expect(privacy).toHaveAttribute('target', '_blank');
  });

  it('keeps the action disabled until name, email and the terms are given (no phone)', async () => {
    renderDialog(vi.fn());
    const submit = screen.getByRole('button', { name: 'Continuar al pago' });

    expect(submit).toBeDisabled();
    expect(screen.queryByLabelText('Celular')).toBeNull();
    fillIn();
    await waitFor(() => expect(screen.getByLabelText('Correo')).toHaveValue('sofia@example.com'));
    expect(submit).toBeDisabled();
    acceptTerms();
    await waitFor(() => expect(submit).toBeEnabled());
  });

  it('sends the name, email and terms only', async () => {
    const onSubmit = vi.fn().mockResolvedValue('created');

    renderDialog(onSubmit);
    fillIn();
    acceptTerms();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        full_name: 'Sofía Herrera',
        email: 'sofia@example.com',
        terms_accepted: true,
      }),
    );
  });

  it('shows the notice when an account already exists', async () => {
    renderDialog(vi.fn().mockResolvedValue('exists'));
    fillIn();
    acceptTerms();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continuar al pago' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));

    expect(await screen.findByText('Ya tienes una cuenta')).toBeInTheDocument();
  });
});
