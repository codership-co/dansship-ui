const PATH = '/cuenta-de-cobro';
const STORAGE_KEY = 'dansship-cuenta-link';

/**
 * Moves the secret of a cuenta de cobro link out of the address, before anything that records
 * addresses (monitoring, history) can see it. A reload of the same tab still finds it.
 */
export function hideCuentaLinkToken() {
  const token = window.location.hash.slice(1);

  if (window.location.pathname.replace(/\/$/, '') !== PATH || !token) return;

  try {
    sessionStorage.setItem(STORAGE_KEY, token);
  } catch {
    // Without storage the address keeps it: the page has to work.
    return;
  }

  window.history.replaceState(window.history.state, '', PATH);
}

export function readCuentaLinkToken() {
  try {
    return window.location.hash.slice(1) || sessionStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return window.location.hash.slice(1);
  }
}
