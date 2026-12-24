import { PaymentStatus, type PurchaseType } from '@core/api';

export const STATUS_OPTIONS: Array<{ value: 'all' | PaymentStatus; labelKey: string }> = [
  { value: 'all', labelKey: 'payments:admin.filter.all' },
  { value: PaymentStatus.PENDING_MANUAL_REVIEW, labelKey: 'payments:status.pending_manual_review' },
  { value: PaymentStatus.PENDING, labelKey: 'payments:status.pending' },
  { value: PaymentStatus.APPROVED, labelKey: 'payments:status.approved' },
  { value: PaymentStatus.REJECTED, labelKey: 'payments:status.rejected' },
  { value: PaymentStatus.CANCELLED, labelKey: 'payments:status.cancelled' },
  { value: PaymentStatus.EXPIRED, labelKey: 'payments:status.expired' },
];

export const PURCHASE_TYPE_OPTIONS: Array<{ value: 'all' | PurchaseType; labelKey: string }> = [
  { value: 'all', labelKey: 'payments:admin.filter.allTypes' },
  { value: 'plan', labelKey: 'payments:purchaseType.plan' },
  { value: 'event', labelKey: 'payments:purchaseType.event' },
  { value: 'event_installment', labelKey: 'payments:purchaseType.event_installment' },
  { value: 'studio_rental', labelKey: 'payments:purchaseType.studio_rental' },
  { value: 'merch', labelKey: 'payments:purchaseType.merch' },
  { value: 'class_recovery', labelKey: 'payments:purchaseType.class_recovery' },
];
