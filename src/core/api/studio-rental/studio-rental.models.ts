import { PaymentMethod, PaymentStatus } from '../payments/payments.models';

export type RentalRequestStatus = 'pending_payment' | 'on_hold' | 'confirmed' | 'cancelled';
export type RentalPaymentOption = 'full' | 'fifty_fifty';

export type RentalRequestType = 'studio_rental' | 'internal_reserved_use';
export type RentalPurpose = 'self_practice' | 'internal_reserved_use';
export type RentalRoleType = 'internal_instructor' | 'external_user';

export type CalendarBlockKind = 'free' | 'occupied';

export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export type RoomResourceType = 'pole' | 'lyra' | 'aerial_fabric' | 'pendular_pole';

/* ---- Rentals by space, several dates and one payment (ADR-091). Decimals arrive as text. ---- */

export interface RentalPrice {
  price: string;
  bulk_price: string;
}

export interface RentalSpaceItem {
  resource_type: RoomResourceType;
  quantity: number;
  price: RentalPrice;
}

export interface RentalSpaceRoom {
  id: string;
  name: string;
  capacity: number;
  description: string | null;
  image_url: string | null;
  /** Null when only its equipment is rented. */
  price: RentalPrice | null;
  items: Array<RentalSpaceItem>;
}

export interface RentalSpaceGroup {
  id: string;
  name: string;
  description: string | null;
  rooms: Array<{ id: string; name: string }>;
  price: RentalPrice;
}

export interface RentalSpaces {
  /** Hours one price covers. */
  rate_hours: number;
  min_charged_hours: number;
  bulk_min_dates: number;
  min_lead_hours: number;
  is_community: boolean;
  rooms: Array<RentalSpaceRoom>;
  space_groups: Array<RentalSpaceGroup>;
}

export interface RentalItemQuantity {
  resource_type: RoomResourceType;
  quantity: number;
}

/** A room, some of its equipment (`items`) or a space group. */
export interface RentalSpaceSelection {
  room_id?: string;
  space_group_id?: string;
  items?: Array<RentalItemQuantity>;
}

export interface RentalFreeTimesPayload extends RentalSpaceSelection {
  from_date: string;
  to_date: string;
}

export interface RentalFreeDay {
  date: string;
  starts: Array<{ start_time: string; latest_end_time: string }>;
}

export interface RentalTimeRange {
  start_time: string;
  end_time: string;
}

export interface RentalQuotePayload extends RentalSpaceSelection {
  dates: Array<RentalTimeRange>;
  payment_option: RentalPaymentOption;
}

export interface RentalQuote {
  is_community: boolean;
  is_bulk: boolean;
  unit_price: string;
  dates: Array<RentalTimeRange & { price: string }>;
  total: string;
  base_amount: string;
  tax_amount: string;
  tax_type_name: string | null;
  tax_rate_percentage: string | null;
  payment_option: RentalPaymentOption;
  can_split: boolean;
  deposit_amount: string | null;
  balance_amount: string | null;
  balance_due_date: string | null;
  due_now: string;
  wallet_amount_applied: string;
  /** Zero when the wallet covers what is due now: there is no payment step. */
  amount_to_charge: string;
}

export interface RentalBookingPayload extends RentalQuotePayload {
  terms_accepted: true;
  /** One per confirmation: sending it again returns the same rental. */
  request_id: string;
}

export interface RentalBookedSpace {
  kind: 'room' | 'items' | 'space_group';
  name: string;
  room_id: string | null;
  space_group_id: string | null;
  items: Array<RentalItemQuantity>;
}

export interface RentalBookingPayment {
  id: string;
  phase: 'full' | 'deposit' | 'balance';
  status: PaymentStatus;
  payment_method_type: string;
  amount: string;
  wallet_amount_applied: string;
  has_proof: boolean;
  expires_at: string | null;
}

export interface RentalBooking {
  id: string;
  status: RentalRequestStatus;
  space: RentalBookedSpace;
  dates: Array<RentalTimeRange & { price: string }>;
  is_community: boolean | null;
  is_bulk: boolean | null;
  unit_price: string | null;
  total_price: string;
  currency: string;
  payment_option: RentalPaymentOption | null;
  balance_due_date: string | null;
  paid_amount: string;
  pending_amount: string;
  payments: Array<RentalBookingPayment>;
  can_cancel: boolean;
  cancellation_reason: string | null;
  created_at: string;
}

/* ---- Admin (ADR-091) ---- */

export type RentalStage =
  'payment_pending' | 'payment_review' | 'balance_pending' | 'balance_overdue' | 'confirmed' | 'cancelled';

/** When the balance is due. Only the general term cancels the rental by itself. */
export type RentalBalanceTerm = 'general' | 'first_date' | 'last_date' | 'custom';

export interface RentalPerson {
  id: string;
  full_name: string;
  /** Null for minors under a guardian. */
  email: string | null;
}

export interface AdminRental extends RentalBooking {
  person: RentalPerson;
  stage: RentalStage;
  balance_term: RentalBalanceTerm;
  can_edit_total: boolean;
  can_register_cash: boolean;
}

export interface AdminRentalPage {
  items: Array<AdminRental>;
  total: number;
  page: number;
  page_size: number;
}

export interface AdminRentalsParams {
  stage?: RentalStage;
  page: number;
  page_size: number;
}

/** Only what is sent changes. `dates` replaces every date, the same number as before. */
export interface RentalEditPayload {
  dates?: Array<RentalTimeRange>;
  total_price?: string;
  balance_term?: RentalBalanceTerm;
  /** Only with the `custom` term. */
  balance_due_date?: string;
  always_for_person?: boolean;
}

export interface RentalPersonTerm {
  person: RentalPerson;
  balance_term: RentalBalanceTerm;
}

export interface RentalRate {
  general_price: string;
  general_bulk_price: string;
  community_price: string;
  community_bulk_price: string;
  tax_type_id: string;
  is_active: boolean;
}

export interface RentalCatalogItem {
  resource_type: RoomResourceType;
  quantity: number;
  rate: RentalRate | null;
}

export interface RentalCatalogRoom {
  id: string;
  name: string;
  rate: RentalRate | null;
  items: Array<RentalCatalogItem>;
}

export interface RentalCatalogGroup {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  rooms: Array<{ id: string; name: string }>;
  rate: RentalRate | null;
}

export interface RentalCatalog {
  rate_hours: number;
  rooms: Array<RentalCatalogRoom>;
  space_groups: Array<RentalCatalogGroup>;
}

/** One target: a room, an equipment type of a room (with its `quantity`) or a space group. */
export interface RentalRatePayload extends RentalRate {
  room_id?: string;
  resource_type?: RoomResourceType;
  space_group_id?: string;
  quantity?: number;
}

export interface SpaceGroupPayload {
  name: string;
  description: string | null;
  room_ids: Array<string>;
  is_active: boolean;
}

export interface RentalSettings {
  min_charged_hours: number;
  bulk_min_dates: number;
  first_payment_hours: number;
  balance_due_days_before: number;
  min_lead_hours: number;
}

export interface InternalUse extends RentalTimeRange {
  id: string;
  room_id: string;
  room_name: string;
  /** Null when it is for the academy. */
  person: RentalPerson | null;
  reason: string | null;
}

export interface InternalUsePayload extends RentalTimeRange {
  room_id: string;
  user_id?: string;
  reason?: string;
}

export interface RentalSlot {
  id: string;
  room_id: string;
  resource_id?: string | null;
  start_time: string;
  end_time: string;
  price: string;
}

export interface GetCalendarParams {
  start_at: string;
  end_at: string;
}

/** @deprecated Prefer GetCalendarParams + getRoomCalendar */
export interface GetAvailabilityParams {
  room_id: string;
  start_at: string;
  end_at: string;
}

export interface CalendarBlock {
  start_time: string;
  end_time: string;
  kind: CalendarBlockKind;
}

export interface RentalRequest {
  id: string;
  user_id: string;
  rental_series_id?: string | null;
  type: RentalRequestType;
  purpose: RentalPurpose;
  role_type: RentalRoleType;
  status: RentalRequestStatus;
  total_price: string;
  currency: string;
  payment_option?: RentalPaymentOption | null;
  balance_due_date?: string | null;
  terms_accepted?: boolean;
  cancellation_reason?: string | null;
  created_at: string;
  updated_at: string;
  slots: Array<RentalSlot>;
  payment_intent_id?: string | null;
  payment_status?: PaymentStatus | null;
  payment_method_type?: PaymentMethod | null;
  payment_proof_url?: string | null;
}

export interface RentalSlotCreate {
  room_id: string;
  resource_id?: string | null;
  start_time: string;
  end_time: string;
}

export interface CreateRentalRequestPayload {
  type?: RentalRequestType;
  purpose?: RentalPurpose;
  terms_accepted: true;
  payment_method_type?: 'transfer' | 'card';
  payment_option?: RentalPaymentOption;
  slots: Array<RentalSlotCreate>;
}

/** When a weekly rental happens: the same shape is priced (`/payments/preview`) and created. */
export interface RentalSeriesSchedule {
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  series_start_date: string;
  series_end_date?: string | null;
  occurrence_count?: number | null;
}

export interface CreateRentalSeriesPayload extends RentalSeriesSchedule {
  room_id: string;
  resource_id?: string | null;
  terms_accepted: true;
  payment_method_type?: 'transfer' | 'card';
  payment_option?: RentalPaymentOption;
}

export interface RentalSeries {
  id: string;
  user_id: string;
  room_id: string;
  resource_id?: string | null;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  series_start_date: string;
  series_end_date?: string | null;
  occurrence_count?: number | null;
  role_type: RentalRoleType;
  status: RentalRequestStatus;
  total_price: string;
  currency: string;
  payment_option?: RentalPaymentOption;
  balance_due_date?: string | null;
  tax_type_id: string;
  benefit_definition_id?: string | null;
  benefit_code_snapshot?: string | null;
  discount_amount?: string | null;
  terms_accepted: boolean;
  cancellation_reason?: string | null;
  created_at: string;
  updated_at: string;
  requests: Array<RentalRequest>;
  payment_intent_id?: string | null;
  payment_status?: PaymentStatus | null;
  payment_method_type?: PaymentMethod | null;
  payment_proof_url?: string | null;
}

export type RentalPaymentResultKind = 'one_off' | 'series';

export interface RentalPaymentResultRoom {
  id: string;
  name: string;
}

export interface RentalPaymentResultResource {
  id: string;
  resource_type: RoomResourceType | (string & {});
  position: number;
  label?: string | null;
}

export interface RentalPaymentResultSlot {
  start_time: string;
  end_time: string;
  price: string;
}

export interface RentalPaymentResultSeries {
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  series_start_date: string;
  series_end_date?: string | null;
  occurrence_count?: number | null;
  occurrence_total: number;
}

export interface RentalPaymentSnapshot {
  id: string;
  status: PaymentStatus;
  payment_method_type: PaymentMethod;
  amount: number;
  wallet_amount_applied: number;
  currency: string;
  tax_type_name?: string | null;
  tax_rate_percentage?: number | null;
  tax_amount?: number | null;
  base_amount?: number | null;
  proof_url?: string | null;
  created_at: string;
  expires_at?: string | null;
}

export interface RentalPaymentResult {
  kind: RentalPaymentResultKind;
  rental_status: RentalRequestStatus;
  room: RentalPaymentResultRoom;
  resource?: RentalPaymentResultResource | null;
  slots: Array<RentalPaymentResultSlot>;
  series?: RentalPaymentResultSeries | null;
  payment: RentalPaymentSnapshot;
  payment_option?: RentalPaymentOption | null;
  balance_due_date?: string | null;
}

export interface ListAvailabilityBlocksParams {
  room_id: string;
}

export interface RoomResourceOption {
  id: string;
  resource_type: RoomResourceType;
  label?: string | null;
  position: number;
  hourly_rental_price: string;
  tax_type_id: string;
  is_active: boolean;
}

export interface StudioRentalRoomOption {
  id: string;
  name: string;
  capacity: number;
  room_type?: string | null;
  description?: string | null;
  hourly_rental_price?: string | null;
  tax_type_id?: string | null;
  image_url?: string | null;
  resources: Array<RoomResourceOption>;
}

/** @deprecated Prefer CalendarBlock via getRoomCalendar */
export interface StudioRentalAvailabilitySlot {
  room_id: string;
  start_time: string;
  end_time: string;
  base_price?: string | null;
}

export interface RoomAvailabilityBlock {
  id: string;
  room_id: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  is_active: boolean;
  notes?: string | null;
}

export interface RoomAvailabilityBlockCreatePayload {
  room_id: string;
  day_of_week: DayOfWeek;
  start_time: string;
  end_time: string;
  is_active?: boolean;
  notes?: string | null;
}

export interface RoomAvailabilityBlockUpdatePayload {
  day_of_week?: DayOfWeek | null;
  start_time?: string | null;
  end_time?: string | null;
  is_active?: boolean | null;
  notes?: string | null;
}

export interface CancelRequestPayload {
  reason?: string;
}

export interface AdminCancelInternalReservedUsePayload {
  reason?: string;
}
