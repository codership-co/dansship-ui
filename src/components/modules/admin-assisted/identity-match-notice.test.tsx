import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { blocksNewAccount, IdentityMatchNotice } from './identity-match-notice';

import '@core/i18n';

import type { IdentityMatchResult } from '@core/api';

const account = {
  user_id: 'u1',
  full_name: 'Laura Beltrán',
  email: 'laura@example.com',
  phone_number: '3000000000',
  is_light_account: true,
};

function renderNotice(result: IdentityMatchResult) {
  const onUseAccount = vi.fn();

  render(<IdentityMatchNotice state={{ status: 'done', result }} subject='event' onUseAccount={onUseAccount} />);

  return { onUseAccount };
}

describe('IdentityMatchNotice', () => {
  afterEach(cleanup);

  it('shows nothing when no account matches', () => {
    renderNotice({ match: 'none', account: null });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers the account found by email', () => {
    const { onUseAccount } = renderNotice({ match: 'email', account });

    expect(screen.getByText('Ya existe una cuenta con ese correo.')).toBeInTheDocument();
    expect(screen.getByText('Laura Beltrán · laura@example.com · 3000000000')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Usar esa cuenta' }));
    expect(onUseAccount).toHaveBeenCalledWith(account);
  });

  it('keeps saving on hold while checking, after a failure and when something matched', () => {
    expect(blocksNewAccount({ status: 'idle' })).toBe(false);
    expect(blocksNewAccount({ status: 'checking' })).toBe(true);
    expect(blocksNewAccount({ status: 'failed' })).toBe(true);
    expect(blocksNewAccount({ status: 'done', result: { match: 'none', account: null } })).toBe(false);
    expect(blocksNewAccount({ status: 'done', result: { match: 'email', account } })).toBe(true);
  });

  it('says when the check could not run', () => {
    render(<IdentityMatchNotice state={{ status: 'failed' }} subject='event' onUseAccount={vi.fn()} />);

    expect(screen.getByText(/No pudimos revisar si ya tiene una cuenta/)).toBeInTheDocument();
  });
});
