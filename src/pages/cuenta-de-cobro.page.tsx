import { useEffect, useState } from 'react';

import { CuentaLinkFlow } from '@components/modules/expense-cuenta';
import { readCuentaLinkToken } from '@core/cuenta-link-token';

/** Public: a person signs a cuenta de cobro from their link, without account (ADR-089). */
export function CuentaDeCobroPage() {
  const [token] = useState(readCuentaLinkToken);

  useEffect(() => {
    // Another link pasted in the same tab only changes the hash.
    const reload = () => window.location.reload();

    window.addEventListener('hashchange', reload);

    return () => window.removeEventListener('hashchange', reload);
  }, []);

  // Their document and bank data are never recorded by the monitoring replay.
  return (
    <main className='min-h-dvh bg-background px-4 py-6' data-sentry-block>
      <CuentaLinkFlow token={token} />
    </main>
  );
}
