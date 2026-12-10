import type { SignupApplication, SignupApplicationResult } from './participation.models';
import type { PaymentMethod, PaymentStatus } from '../payments/payments.models';

/** Who buys without a session: what she typed, never an account's data (ADR-062, addendum 2026-12-09). */
export interface GuestBuyer {
  full_name: string;
  email: string;
}

/** The same body as a signed-in signup, plus the buyer and Dansship's terms and data policy. */
export interface GuestSignupApplication extends SignupApplication {
  buyer: GuestBuyer;
  accepted_legal_terms?: boolean;
}

/** The signup answer plus the pass that pays this purchase only, for a short time. */
export interface GuestSignupResult extends SignupApplicationResult {
  guest_pass: string | null;
  guest_pass_expires_at: string | null;
}

/** What a guest pass may read of its payment: no account data. */
export interface GuestPaymentStatus {
  id: string;
  amount: number;
  currency: string;
  purchase_type: string;
  reference_id: string;
  payment_method_type: PaymentMethod;
  status: PaymentStatus;
  proof_uploaded: boolean;
  expires_at: string | null;
  created_at: string;
}
