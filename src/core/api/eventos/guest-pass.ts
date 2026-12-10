/**
 * The guest pass of a purchase made without a session, kept for this tab only (sessionStorage), keyed by
 * its payment intent. It pays that purchase for a short time; the result page, in the same tab, finds it
 * there. Nothing of an account is stored: only the pass and the email the buyer typed.
 */
export interface StoredGuestPass {
  pass: string;
  expiresAt: string | null;
  email: string;
  /** A ticket purchase: each entry goes to its own email or to the shared inbox. */
  tickets: boolean;
  /** The shared inbox of a ticket purchase, when there is one. */
  inbox: string | null;
}

const KEY_PREFIX = 'dansship.guestPass.';

export function saveGuestPass(intentId: string, value: StoredGuestPass): void {
  try {
    sessionStorage.setItem(`${KEY_PREFIX}${intentId}`, JSON.stringify(value));
  } catch {
    // Private mode or storage full: the purchase still reaches the email.
  }
}

/** The pass of this intent, or null when missing or past its expiry. */
export function readGuestPass(intentId: string, now: Date = new Date()): StoredGuestPass | null {
  try {
    const raw = sessionStorage.getItem(`${KEY_PREFIX}${intentId}`);

    if (!raw) return null;

    const value = JSON.parse(raw) as StoredGuestPass;

    if (value.expiresAt && new Date(value.expiresAt).getTime() <= now.getTime()) {
      sessionStorage.removeItem(`${KEY_PREFIX}${intentId}`);

      return null;
    }

    return value;
  } catch {
    return null;
  }
}
