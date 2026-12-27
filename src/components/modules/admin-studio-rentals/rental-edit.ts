import { type RentalDate, toRentalDate, toTimeRange } from '../studio-rental/rental-schedule';

import type { AdminRental, RentalBalanceTerm, RentalEditPayload } from '@core/api';

export interface RentalEditForm {
  dates: Array<RentalDate>;
  /** Digits only. */
  total: string;
  term: RentalBalanceTerm;
  dueDate: string;
  always: boolean;
}

/** There is a balance whose term can change. */
export function hasBalanceTerm(rental: AdminRental): boolean {
  return rental.payment_option === 'fifty_fifty' && !['confirmed', 'cancelled'].includes(rental.stage);
}

export function toEditForm(rental: AdminRental): RentalEditForm {
  return {
    dates: rental.dates.map(toRentalDate),
    total: String(Number(rental.total_price)),
    term: rental.balance_term,
    dueDate: rental.balance_due_date ?? '',
    always: false,
  };
}

/** Locale key of what is wrong in the form, before asking the API. */
export function editProblem(form: RentalEditForm): string | null {
  if (form.dates.some(date => !date.day || date.end <= date.start)) return 'invalidHours';

  if (new Set(form.dates.map(date => date.day)).size !== form.dates.length) return 'invalidDates';

  if (!(Number(form.total) > 0)) return 'missingTotal';

  return form.term === 'custom' && !form.dueDate ? 'missingDueDate' : null;
}

/** Only what changed, so saving never touches the rest. Null when nothing did. */
export function toEditPayload(rental: AdminRental, form: RentalEditForm): RentalEditPayload | null {
  const before = toEditForm(rental);
  const payload: RentalEditPayload = {};

  if (JSON.stringify(form.dates) !== JSON.stringify(before.dates)) payload.dates = form.dates.map(toTimeRange);

  if (rental.can_edit_total && Number(form.total) !== Number(before.total)) payload.total_price = form.total;

  if (hasBalanceTerm(rental)) {
    const isCustom = form.term === 'custom';
    const always = form.always && !isCustom;

    if (form.term !== before.term || always || (isCustom && form.dueDate !== before.dueDate)) {
      payload.balance_term = form.term;

      if (isCustom) payload.balance_due_date = form.dueDate;

      if (always) payload.always_for_person = true;
    }
  }

  return Object.keys(payload).length > 0 ? payload : null;
}
