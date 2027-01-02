import { addBreadcrumb, withScope, captureException } from '@sentry/react';
import { HttpClientError, LoggerParams, RequestState } from 'polpo-http-client';

import { isDynamicImportError } from '../../helpers/chunk-load';
import { toPathTemplate } from '../http-path';

export enum DANSSHIP_ERROR_CATEGORY {
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  CONFLICT = 'CONFLICT',
  BUSINESS_RULE_VIOLATION = 'BUSINESS_RULE_VIOLATION',
  SYSTEM_ERROR = 'SYSTEM_ERROR',
}

/* eslint-disable */
export enum DANSSHIP_ERROR_CODE {
  // HTTP & General Error Codes
  BAD_REQUEST = 'BAD_REQUEST', // BUSINESS_RULE_VIOLATION = Generic bad request (malformed payload, invalid parameters) |
  BAD_REQUEST_GENERIC = 'BAD_REQUEST_GENERIC', // BUSINESS_RULE_VIOLATION = Generic bad request placeholder |
  UNAUTHORIZED = 'UNAUTHORIZED', // AUTHENTICATION_ERROR = No valid authentication credentials provided |
  FORBIDDEN = 'FORBIDDEN', // AUTHORIZATION_ERROR = Authenticated user lacks required permissions |
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND', // RESOURCE_NOT_FOUND = Generic not-found error |
  METHOD_NOT_ALLOWED = 'METHOD_NOT_ALLOWED', // BUSINESS_RULE_VIOLATION = HTTP method not allowed on resource |
  CONFLICT = 'CONFLICT', // CONFLICT = Generic conflict (e.g., duplicate, state violation) |
  DOCUMENT_NOT_AVAILABLE = 'DOCUMENT_NOT_AVAILABLE', // CONFLICT = Document cannot be used for a managed account; no account is identified |
  MANAGED_AGE_RANGE = 'MANAGED_AGE_RANGE', // VALIDATION_ERROR = Managed account age is outside 3 to 17 |
  MANAGED_ACCOUNT_INACTIVE = 'MANAGED_ACCOUNT_INACTIVE', // VALIDATION_ERROR = The managed attendee or companion is deactivated |
  MANAGED_NO_ACTIVE_GUARDIAN = 'MANAGED_NO_ACTIVE_GUARDIAN', // VALIDATION_ERROR = The managed attendee or companion has no active guardian |
  MANAGED_ACCOUNT_RESTRICTED = 'MANAGED_ACCOUNT_RESTRICTED', // VALIDATION_ERROR = A managed account cannot do this (purchase, gift, Duo, wallet, referral, login) |
  TOO_MANY_REQUESTS = 'TOO_MANY_REQUESTS', // BUSINESS_RULE_VIOLATION = Rate limit exceeded |
  VALIDATION_FAILED = 'VALIDATION_FAILED', // VALIDATION_ERROR = Request validation failed (see `details.errors` for field-level errors) |
  CLIENT_ERROR = 'CLIENT_ERROR', // BUSINESS_RULE_VIOLATION = Catch-all for unspecified 4xx errors |
  SERVER_ERROR = 'SERVER_ERROR', // SYSTEM_ERROR = Catch-all for unspecified 5xx errors |
  HTTP_ERROR = 'HTTP_ERROR', // SYSTEM_ERROR = Catch-all for unspecified HTTP errors |
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR', // SYSTEM_ERROR = Unexpected server error |

  // Authentication & Authorization
  EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED',
  TEMP_PASSWORD_EXPIRED = 'TEMP_PASSWORD_EXPIRED',
  TEMP_PASSWORD_REUSE = 'TEMP_PASSWORD_REUSE',
  PASSWORD_CHANGE_REQUIRED = 'PASSWORD_CHANGE_REQUIRED',
  AUTH_TOKEN_MISSING = 'AUTH_TOKEN_MISSING', // AUTHENTICATION_ERROR = No Bearer token in Authorization header |
  AUTH_TOKEN_INVALID = 'AUTH_TOKEN_INVALID', // AUTHENTICATION_ERROR = Bearer token is invalid or malformed |
  AUTH_TOKEN_EXPIRED = 'AUTH_TOKEN_EXPIRED', // AUTHENTICATION_ERROR = Bearer token has expired |
  AUTH_TOKEN_PAYLOAD_INVALID = 'AUTH_TOKEN_PAYLOAD_INVALID', // AUTHENTICATION_ERROR = Token payload is invalid or missing required claims |
  AUTH_USER_NOT_FOUND = 'AUTH_USER_NOT_FOUND', // AUTHENTICATION_ERROR = User referenced in token does not exist |
  AUTH_USER_INACTIVE = 'AUTH_USER_INACTIVE', // AUTHENTICATION_ERROR = User account is inactive or deactivated |
  AUTH_OTP_ATTEMPTS_EXCEEDED = 'AUTH_OTP_ATTEMPTS_EXCEEDED', // VALIDATION_ERROR = Too many failed password-reset codes for the account |
  AUTH_OTP_INVALID = 'AUTH_OTP_INVALID', // VALIDATION_ERROR = Password-reset OTP is invalid, expired, or already used |
  GOOGLE_AUTH_NOT_ALLOWED_FOR_ADMIN = 'GOOGLE_AUTH_NOT_ALLOWED_FOR_ADMIN',
  GOOGLE_EMAIL_NOT_VERIFIED = 'GOOGLE_EMAIL_NOT_VERIFIED',
  GOOGLE_ACCOUNT_CONFLICT = 'GOOGLE_ACCOUNT_CONFLICT',
  GOOGLE_TOKEN_INVALID = 'GOOGLE_TOKEN_INVALID',
  GOOGLE_OAUTH_NOT_CONFIGURED = 'GOOGLE_OAUTH_NOT_CONFIGURED',
  PERMISSION_DENIED = 'PERMISSION_DENIED', // AUTHORIZATION_ERROR = User lacks required permission for the action/resource |

  // Onboarding & Onboarding Flows
  ACCOUNT_CLAIM_LINK_INVALID = 'ACCOUNT_CLAIM_LINK_INVALID', // 400 = the "create your password" link does not exist or expired
  ACCOUNT_CLAIM_LINK_USED = 'ACCOUNT_CLAIM_LINK_USED', // 400 = the link was used or the account already has a password
  ACCOUNT_CLAIM_REQUIRED = 'ACCOUNT_CLAIM_REQUIRED', // 409 = light account: the create-password link was emailed instead
  AUTH_LIGHT_ACCOUNT = 'AUTH_LIGHT_ACCOUNT', // 401 = a light account holds no session (guest checkout, ADR-062)
  ONBOARDING_REQUIRED = 'ONBOARDING_REQUIRED', // AUTHORIZATION_ERROR = User has not completed required onboarding steps |
  ONBOARDING_STEP_INVALID = 'ONBOARDING_STEP_INVALID', // VALIDATION_ERROR = Onboarding step payload is invalid |
  ONBOARDING_UPLOAD_PURPOSE_NOT_ALLOWED = 'ONBOARDING_UPLOAD_PURPOSE_NOT_ALLOWED', // VALIDATION_ERROR = Upload purpose not allowed for this user |

  // Schedules & Agenda
  SCHEDULE_RESOURCE_NOT_FOUND = 'SCHEDULE_RESOURCE_NOT_FOUND', // RESOURCE_NOT_FOUND = Schedule week or scheduled class not found |
  SCHEDULE_OVERLAP_CONFLICT = 'SCHEDULE_OVERLAP_CONFLICT', // CONFLICT = Generic schedule overlap (see `details.conflict_type` for specifics) |
  SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT = 'SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT', // CONFLICT = Instructor has another class during the same time slot |
  SCHEDULE_ROOM_OVERLAP_CONFLICT = 'SCHEDULE_ROOM_OVERLAP_CONFLICT', // CONFLICT = Room is booked for another class during the same time slot |
  CLASS_TYPE_NOT_FOUND = 'CLASS_TYPE_NOT_FOUND', // RESOURCE_NOT_FOUND = Class type does not exist |
  CLASS_TYPE_NAME_TAKEN = 'CLASS_TYPE_NAME_TAKEN', // CONFLICT = Another class type already has this name |
  CLASS_TYPE_INACTIVE = 'CLASS_TYPE_INACTIVE', // CONFLICT = An inactive class type cannot be given to a class |
  INVALID_SCHEDULE_STATE = 'INVALID_SCHEDULE_STATE', // BUSINESS_RULE_VIOLATION = Schedule state transition is invalid (e.g., can only edit unpublished schedules) |
  SCHEDULE_CANCEL_NOTE_REQUIRED = 'SCHEDULE_CANCEL_NOTE_REQUIRED', // BUSINESS_RULE_VIOLATION = Cancelling a class that already started requires a cancellation note |
  SCHEDULE_CLASS_ALREADY_BILLED = 'SCHEDULE_CLASS_ALREADY_BILLED', // CONFLICT = Class is in an issued instructor payment document; void it before cancelling |
  SCHEDULE_CLASS_CREDITS_MUST_BE_RETURNED = 'SCHEDULE_CLASS_CREDITS_MUST_BE_RETURNED', // BUSINESS_RULE_VIOLATION = Only a class that already started can be cancelled without giving the class back |
  AGENDA_INVALID_RANGE = 'AGENDA_INVALID_RANGE', // VALIDATION_ERROR = Invalid date range for agenda query (e.g., start_date > end_date) |
  AGENDA_ROOM_OCCUPANCY_CONFLICT = 'AGENDA_ROOM_OCCUPANCY_CONFLICT', // CONFLICT = Room occupancy rule violation (cross-domain scheduling conflict) |
  INSTRUCTOR_SCHEDULE_CONFLICT = 'INSTRUCTOR_SCHEDULE_CONFLICT', // CONFLICT = Instructor is already in an overlapping class or event session |
  SCHEDULE_TEMPLATE_NOT_FOUND = 'SCHEDULE_TEMPLATE_NOT_FOUND', // RESOURCE_NOT_FOUND = Schedule template does not exist (ADR-092) |
  SCHEDULE_TEMPLATE_NAME_TAKEN = 'SCHEDULE_TEMPLATE_NAME_TAKEN', // CONFLICT = Another template already has this name |
  SCHEDULE_TEMPLATE_ACTIVE = 'SCHEDULE_TEMPLATE_ACTIVE', // CONFLICT = The active template cannot be deleted |
  SCHEDULE_TEMPLATE_ACTIVATION_CONFLICT = 'SCHEDULE_TEMPLATE_ACTIVATION_CONFLICT', // CONFLICT = Two templates were activated at the same time |
  SCHEDULE_TEMPLATE_CLASS_NOT_FOUND = 'SCHEDULE_TEMPLATE_CLASS_NOT_FOUND', // RESOURCE_NOT_FOUND = The class is not in this template |
  SCHEDULE_TEMPLATE_CLASS_INVALID = 'SCHEDULE_TEMPLATE_CLASS_INVALID', // VALIDATION_ERROR = Class, room or instructor missing or inactive (details.field) |
  SCHEDULE_TEMPLATE_EMPTY = 'SCHEDULE_TEMPLATE_EMPTY', // VALIDATION_ERROR = The template leaves no class for that week |
  SCHEDULE_WEEK_NOT_FUTURE = 'SCHEDULE_WEEK_NOT_FUTURE', // VALIDATION_ERROR = Only a future week can be generated |
  SCHEDULE_WEEK_DRAFT_NOT_EMPTY = 'SCHEDULE_WEEK_DRAFT_NOT_EMPTY', // CONFLICT = The week already has a draft (details.class_count) |
  SCHEDULE_WEEK_ALREADY_PUBLISHED = 'SCHEDULE_WEEK_ALREADY_PUBLISHED', // CONFLICT = A published or archived week cannot be generated again |
  SCHEDULE_WEEK_CHANGED = 'SCHEDULE_WEEK_CHANGED', // CONFLICT = The draft was generated again after it was loaded |
  SCHEDULE_PENDING_CLASS_NOT_FOUND = 'SCHEDULE_PENDING_CLASS_NOT_FOUND', // RESOURCE_NOT_FOUND = The pending class was already added or dropped |
  SCHEDULE_SPECIAL_DATE_PAST = 'SCHEDULE_SPECIAL_DATE_PAST', // VALIDATION_ERROR = A past date cannot be marked or cleared |
  SCHEDULE_CALENDAR_INVALID_RANGE = 'SCHEDULE_CALENDAR_INVALID_RANGE', // VALIDATION_ERROR = Invalid range of special days |
  SCHEDULE_HOLIDAY_RULE_INVALID = 'SCHEDULE_HOLIDAY_RULE_INVALID', // VALIDATION_ERROR = first_start_time must be before cutoff_time |

  // Bookings
  CLASS_FULL = 'CLASS_FULL',
  BOOKING_NOT_FOUND = 'BOOKING_NOT_FOUND', // RESOURCE_NOT_FOUND = Booking does not exist |
  SCHEDULED_CLASS_NOT_FOUND = 'SCHEDULED_CLASS_NOT_FOUND', // RESOURCE_NOT_FOUND = Scheduled class is not available for booking |
  BOOKING_CLASS_FULL = 'BOOKING_CLASS_FULL', // CONFLICT = Class is at full capacity |
  BOOKING_TIME_OVERLAP = 'BOOKING_TIME_OVERLAP', // CONFLICT = Student already has a booking during the proposed time slot |
  BOOKING_SUBSCRIPTION_NOT_ELIGIBLE = 'BOOKING_SUBSCRIPTION_NOT_ELIGIBLE', // VALIDATION_ERROR = Student's subscription plan does not support this class or resource |
  BOOKING_SUBSCRIPTION_NOT_STARTED = 'BOOKING_SUBSCRIPTION_NOT_STARTED', // VALIDATION_ERROR = Class is before the plan start date |
  BOOKING_SUBSCRIPTION_EXPIRED = 'BOOKING_SUBSCRIPTION_EXPIRED', // VALIDATION_ERROR = Class is after the plan expiration date |
  BOOKING_SUBSCRIPTION_FROZEN = 'BOOKING_SUBSCRIPTION_FROZEN', // VALIDATION_ERROR = A covering plan is frozen and no other plan pays |
  BOOKING_SUBSCRIPTION_FREEZE_SCHEDULED = 'BOOKING_SUBSCRIPTION_FREEZE_SCHEDULED', // VALIDATION_ERROR = Every in-date covering plan has a freeze scheduled over the class day |
  BOOKING_CLASS_GROUP_NOT_COVERED = 'BOOKING_CLASS_GROUP_NOT_COVERED', // VALIDATION_ERROR = Active subscription does not cover this class group |
  BOOKING_POLICY_NOT_FOUND = 'BOOKING_POLICY_NOT_FOUND', // RESOURCE_NOT_FOUND = Booking policy configuration does not exist |
  BOOKING_LATE_JOIN_CLOSED = 'BOOKING_LATE_JOIN_CLOSED', // VALIDATION_ERROR = Class late-join window has closed |
  BOOKING_INSTRUCTOR_OWN_CLASS = 'BOOKING_INSTRUCTOR_OWN_CLASS', // VALIDATION_ERROR = Instructor cannot book the class they are assigned to teach |
  BOOKING_INSTRUCTOR_TEACHING_OVERLAP = 'BOOKING_INSTRUCTOR_TEACHING_OVERLAP', // VALIDATION_ERROR = Instructor cannot book a class that overlaps a teaching assignment |
  BOOKING_ALREADY_BOOKED = 'BOOKING_ALREADY_BOOKED', // VALIDATION_ERROR = The user already has a booking for this class |
  CLASS_SEAT_ALERT_CLASS_NOT_FULL = 'CLASS_SEAT_ALERT_CLASS_NOT_FULL', // BUSINESS_RULE_VIOLATION = The class has seats; book it instead |
  CLASS_SEAT_ALERT_CLOSED = 'CLASS_SEAT_ALERT_CLOSED', // BUSINESS_RULE_VIOLATION = Too close to the class, or seat alerts are off |
  BOOKING_CLASS_CANCELLED = 'BOOKING_CLASS_CANCELLED', // VALIDATION_ERROR = Class is cancelled and cannot take this booking: not started, draft week, or a seat already held |
  BOOKING_NOT_CANCELLABLE = 'BOOKING_NOT_CANCELLABLE', // BUSINESS_RULE_VIOLATION = Booking is not active and cannot be cancelled |
  TWO_FOR_ONE_NOT_ELIGIBLE = 'TWO_FOR_ONE_NOT_ELIGIBLE',
  TWO_FOR_ONE_COMPANION_NOT_FOUND = 'TWO_FOR_ONE_COMPANION_NOT_FOUND',
  TWO_FOR_ONE_SELF_REFERENCE = 'TWO_FOR_ONE_SELF_REFERENCE',
  TWO_FOR_ONE_WEEK_NOT_FOUND = 'TWO_FOR_ONE_WEEK_NOT_FOUND',
  TWO_FOR_ONE_DATE_OUTSIDE_WEEK = 'TWO_FOR_ONE_DATE_OUTSIDE_WEEK',
  TWO_FOR_ONE_DATE_IN_PAST = 'TWO_FOR_ONE_DATE_IN_PAST',
  TWO_FOR_ONE_WEEK_LOCKED = 'TWO_FOR_ONE_WEEK_LOCKED',

  // Payments & Payment Intents
  PAYMENT_INTENT_NOT_FOUND = 'PAYMENT_INTENT_NOT_FOUND', // RESOURCE_NOT_FOUND = Payment intent does not exist |
  PAYMENT_INTENT_INVALID_REQUEST = 'PAYMENT_INTENT_INVALID_REQUEST', // VALIDATION_ERROR = Payment intent request payload is invalid |
  PAYMENT_INTENT_NOT_REVIEWABLE = 'PAYMENT_INTENT_NOT_REVIEWABLE', // CONFLICT = Payment intent is not in a reviewable state |
  PAYMENT_INTENT_NOT_CANCELLABLE = 'PAYMENT_INTENT_NOT_CANCELLABLE', // CONFLICT = Payment intent cannot be cancelled in its current state |
  PAYMENT_INTENT_EXPIRED = 'PAYMENT_INTENT_EXPIRED', // CONFLICT = Payment intent has expired |
  PAYMENT_INTENT_UNAUTHORIZED = 'PAYMENT_INTENT_UNAUTHORIZED', // AUTHORIZATION_ERROR = User is not authorized to review/approve this payment intent |
  PAYMENT_METHOD_NOT_AVAILABLE = 'PAYMENT_METHOD_NOT_AVAILABLE', // VALIDATION_ERROR = Selected payment method is not available or configured |
  PAYMENT_PROOF_NOT_AVAILABLE = 'PAYMENT_PROOF_NOT_AVAILABLE', // RESOURCE_NOT_FOUND = Payment proof file does not exist |
  PAYMENT_PROOF_KEY_INVALID = 'PAYMENT_PROOF_KEY_INVALID', // VALIDATION_ERROR = Proof file key was not issued for this payment |
  PAYMENT_PROOF_UPLOAD_FAILED = 'PAYMENT_PROOF_UPLOAD_FAILED', // SYSTEM_ERROR = File upload to storage service failed |
  INSTRUCTOR_PAYMENT_DOCUMENT_NOT_CONFIRMED = 'INSTRUCTOR_PAYMENT_DOCUMENT_NOT_CONFIRMED', // BUSINESS_RULE_VIOLATION = Only a confirmed cuenta de cobro can be marked paid |
  INSTRUCTOR_PAYMENT_NO_NEW_CLASSES = 'INSTRUCTOR_PAYMENT_NO_NEW_CLASSES', // BUSINESS_RULE_VIOLATION = No new already-started classes remain for this cuenta de cobro |
  PAYMENT_ASSIGNMENT_OVERLAP = 'PAYMENT_ASSIGNMENT_OVERLAP', // VALIDATION_ERROR = The dates overlap another payment assignment of the person |
  INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED = 'INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED', // VALIDATION_ERROR = A regular instructor cannot generate a cuenta de cobro for the current or future month |
  INSTRUCTOR_PAYMENT_PREVIOUS_CUT_NOT_CONFIRMED = 'INSTRUCTOR_PAYMENT_PREVIOUS_CUT_NOT_CONFIRMED', // VALIDATION_ERROR = An earlier cut of the month has a cuenta de cobro that is not confirmed yet |
  PAYMENT_MONTH_CUTS_INVALID = 'PAYMENT_MONTH_CUTS_INVALID', // VALIDATION_ERROR = The cuts leave a gap, overlap, or open out of order |
  PAYMENT_MONTH_CUTS_IN_USE = 'PAYMENT_MONTH_CUTS_IN_USE', // CONFLICT = The month already has a cuenta de cobro, so its cut ranges are frozen |
  INSTRUCTOR_PAYMENT_NO_PENDING_EXTRAS = 'INSTRUCTOR_PAYMENT_NO_PENDING_EXTRAS', // VALIDATION_ERROR = An extras-only month has no pending extras to include |
  SOCIAL_SECURITY_PROOF_NOT_REQUESTED = 'SOCIAL_SECURITY_PROOF_NOT_REQUESTED', // VALIDATION_ERROR = The social security planilla was not requested for this period, or the request was withdrawn |

  DUO_SELF_REFERENCE = 'DUO_SELF_REFERENCE',
  DUO_NOT_AVAILABLE = 'DUO_NOT_AVAILABLE',
  DUO_PLAN_NOT_ELIGIBLE = 'DUO_PLAN_NOT_ELIGIBLE',
  DUO_DISCOUNT_NOT_ALLOWED = 'DUO_DISCOUNT_NOT_ALLOWED',
  DUO_GIFT_COMBINATION = 'DUO_GIFT_COMBINATION',
  DUO_INVALID_PARTNER_EMAIL = 'DUO_INVALID_PARTNER_EMAIL',
  QUARTERLY_DUO_COMBINATION = 'QUARTERLY_DUO_COMBINATION',

  // Promotions (ADR-063)
  PROMOTION_TERMS_NOT_ACCEPTED = 'PROMOTION_TERMS_NOT_ACCEPTED', // VALIDATION_ERROR = The purchase needs the promotion terms accepted |
  PROMOTION_TERMS_VERSION_MISMATCH = 'PROMOTION_TERMS_VERSION_MISMATCH', // CONFLICT = The terms changed after the buyer saw them |
  PROMOTION_TERMS_INVALID = 'PROMOTION_TERMS_INVALID', // VALIDATION_ERROR = Terms PDF or title rejected |
  BENEFIT_WINDOW_TERMS_NOT_SUPPORTED = 'BENEFIT_WINDOW_TERMS_NOT_SUPPORTED', // RESOURCE_NOT_FOUND = The window is not a promotion |

  // Studio Rentals
  PAYMENT_UNDER_REVIEW = 'PAYMENT_UNDER_REVIEW', // CONFLICT = A receipt was sent: review it before registering cash or cancelling the rental |
  STUDIO_RENTAL_REQUEST_NOT_FOUND = 'STUDIO_RENTAL_REQUEST_NOT_FOUND', // RESOURCE_NOT_FOUND = Studio rental request does not exist |
  STUDIO_RENTAL_INVALID_REQUEST = 'STUDIO_RENTAL_INVALID_REQUEST', // VALIDATION_ERROR = Studio rental request payload is invalid |
  STUDIO_RENTAL_LEAD_TIME_REQUIRED = 'STUDIO_RENTAL_LEAD_TIME_REQUIRED', // VALIDATION_ERROR = Rentals require at least 24h lead time |
  STUDIO_RENTAL_INVALID_AVAILABILITY_RANGE = 'STUDIO_RENTAL_INVALID_AVAILABILITY_RANGE', // VALIDATION_ERROR = Invalid date/time range for availability check |
  STUDIO_RENTAL_SLOT_CONFLICT = 'STUDIO_RENTAL_SLOT_CONFLICT', // CONFLICT = Selected time slot conflicts with another rental or blocked time |
  STUDIO_RENTAL_OUTSIDE_AVAILABILITY = 'STUDIO_RENTAL_OUTSIDE_AVAILABILITY', // CONFLICT = Selected time is outside configured rental availability windows |
  STUDIO_RENTAL_PAYMENT_CONFLICT = 'STUDIO_RENTAL_PAYMENT_CONFLICT', // CONFLICT = Payment issue prevents rental confirmation |
  STUDIO_RENTAL_INVALID_STATE_TRANSITION = 'STUDIO_RENTAL_INVALID_STATE_TRANSITION', // CONFLICT = Rental state transition is invalid (e.g., cannot cancel after payment is submitted) |
  STUDIO_RENTAL_INVALID_AVAILABILITY_BLOCK = 'STUDIO_RENTAL_INVALID_AVAILABILITY_BLOCK', // VALIDATION_ERROR = Weekly availability block is invalid |
  STUDIO_RENTAL_AVAILABILITY_BLOCK_NOT_FOUND = 'STUDIO_RENTAL_AVAILABILITY_BLOCK_NOT_FOUND', // RESOURCE_NOT_FOUND = Weekly availability block does not exist |
  STUDIO_RENTAL_SPACE_NOT_FOUND = 'STUDIO_RENTAL_SPACE_NOT_FOUND', // RESOURCE_NOT_FOUND = Room or space group does not exist or is switched off |
  STUDIO_RENTAL_RATE_NOT_CONFIGURED = 'STUDIO_RENTAL_RATE_NOT_CONFIGURED', // CONFLICT = The space or equipment has no active rental price |
  STUDIO_RENTAL_MIXED_TAXES = 'STUDIO_RENTAL_MIXED_TAXES', // CONFLICT = The selected equipment types have different tax types |
  STUDIO_RENTAL_NOT_ENOUGH_UNITS = 'STUDIO_RENTAL_NOT_ENOUGH_UNITS', // VALIDATION_ERROR = More units than the room rents |
  STUDIO_RENTAL_INVALID_DATES = 'STUDIO_RENTAL_INVALID_DATES', // VALIDATION_ERROR = Two schedules on one day, or one not in whole hours |
  STUDIO_RENTAL_SPLIT_NOT_AVAILABLE = 'STUDIO_RENTAL_SPLIT_NOT_AVAILABLE', // VALIDATION_ERROR = Half payment asked when the balance would already be due |
  STUDIO_RENTAL_INVALID_TAX_TYPE = 'STUDIO_RENTAL_INVALID_TAX_TYPE', // VALIDATION_ERROR = Rate: the tax type does not exist or is inactive |
  STUDIO_RENTAL_INVALID_SPACE_GROUP = 'STUDIO_RENTAL_INVALID_SPACE_GROUP', // VALIDATION_ERROR = Space group: fewer than two different active rooms |
  STUDIO_RENTAL_SPACE_GROUP_NAME_TAKEN = 'STUDIO_RENTAL_SPACE_GROUP_NAME_TAKEN', // CONFLICT = Another space group already has this name |
  STUDIO_RENTAL_DATES_COUNT_CHANGED = 'STUDIO_RENTAL_DATES_COUNT_CHANGED', // VALIDATION_ERROR = An edit sent more or fewer dates than the rental has |
  STUDIO_RENTAL_TOTAL_LOCKED = 'STUDIO_RENTAL_TOTAL_LOCKED', // CONFLICT = The total changes only while nothing is paid and no receipt was sent |
  STUDIO_RENTAL_NO_BALANCE = 'STUDIO_RENTAL_NO_BALANCE', // CONFLICT = The rental has no balance to pay |
  STUDIO_RENTAL_INVALID_DUE_DATE = 'STUDIO_RENTAL_INVALID_DUE_DATE', // VALIDATION_ERROR = The new due date of the balance is in the past |
  STUDIO_RENTAL_NOTHING_TO_PAY = 'STUDIO_RENTAL_NOTHING_TO_PAY', // CONFLICT = Cash payment: the rental has no pending payment |
  STUDIO_RENTAL_PAYMENT_CHANGED = 'STUDIO_RENTAL_PAYMENT_CHANGED', // CONFLICT = Cash payment: the rental now waits for another payment |
  STUDIO_RENTAL_PERSON_NOT_FOUND = 'STUDIO_RENTAL_PERSON_NOT_FOUND', // RESOURCE_NOT_FOUND = The person does not exist or is inactive |
  INTERNAL_RESERVED_USE_INVALID_REQUEST = 'INTERNAL_RESERVED_USE_INVALID_REQUEST', // VALIDATION_ERROR = Internal reserved-use booking request is invalid |
  INTERNAL_RESERVED_USE_NOT_FOUND = 'INTERNAL_RESERVED_USE_NOT_FOUND', // RESOURCE_NOT_FOUND = Internal reserved-use booking does not exist |

  // Picture uploads (ADR-098)
  IMAGE_INVALID = 'IMAGE_INVALID', // VALIDATION_ERROR = The file is not a readable picture |
  IMAGE_TOO_LARGE = 'IMAGE_TOO_LARGE', // VALIDATION_ERROR = Over 20 MB or 60 megapixels |
  IMAGE_UPLOAD_NOT_FOUND = 'IMAGE_UPLOAD_NOT_FOUND', // VALIDATION_ERROR = The file was never uploaded |
  IMAGE_PROCESSING_FAILED = 'IMAGE_PROCESSING_FAILED', // VALIDATION_ERROR = Storage failed while processing; safe to retry |

  // Products & Inventory (Merch Store)
  PRODUCT_NOT_FOUND = 'PRODUCT_NOT_FOUND', // RESOURCE_NOT_FOUND = Product does not exist |
  DUPLICATE_SKU = 'DUPLICATE_SKU', // CONFLICT = Product SKU already exists in catalog |
  MERCH_IMAGE_UPLOAD_NOT_CONFIGURED = 'MERCH_IMAGE_UPLOAD_NOT_CONFIGURED', // SYSTEM_ERROR = Image upload service is not configured |
  MERCH_IMAGE_UPLOAD_FAILED = 'MERCH_IMAGE_UPLOAD_FAILED', // SYSTEM_ERROR = Product image upload failed |
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND', // RESOURCE_NOT_FOUND = Merch order does not exist |
  INVALID_ORDER_ITEMS = 'INVALID_ORDER_ITEMS', // VALIDATION_ERROR = Order items list is empty or invalid |
  MERCH_TOTAL_CHANGED = 'MERCH_TOTAL_CHANGED', // CONFLICT = Prices changed since the cart was quoted |
  INSUFFICIENT_STOCK = 'INSUFFICIENT_STOCK', // CONFLICT = Product stock is insufficient to fulfill order |
  STOCK_DEPLETED_SINCE_ORDER = 'STOCK_DEPLETED_SINCE_ORDER', // CONFLICT = Product stock was depleted after order was placed but before payment confirmed |
  INVALID_ORDER_STATUS_TRANSITION = 'INVALID_ORDER_STATUS_TRANSITION', // CONFLICT = Order status transition is invalid (e.g., cannot cancel a completed order) |

  // Figures (Skills/Moves)
  FIGURE_IMAGE_UPLOAD_NOT_CONFIGURED = 'FIGURE_IMAGE_UPLOAD_NOT_CONFIGURED', // SYSTEM_ERROR = Figure image upload service is not configured |
  FIGURE_IMAGE_UPLOAD_FAILED = 'FIGURE_IMAGE_UPLOAD_FAILED', // SYSTEM_ERROR = Figure image upload failed |

  // Payment Gateway Integration
  UNSUPPORTED_PURCHASE_TYPE = 'UNSUPPORTED_PURCHASE_TYPE', // VALIDATION_ERROR = Payment gateway does not support the requested purchase type |

  // Halloween wheel
  HALLOWEEN_WHEEL_CLOSED = 'HALLOWEEN_WHEEL_CLOSED', // CONFLICT = The promotional window is closed |
  HALLOWEEN_ALREADY_SPUN = 'HALLOWEEN_ALREADY_SPUN', // CONFLICT = This student already has a spin |
  HALLOWEEN_STUDENT_NOT_FOUND = 'HALLOWEEN_STUDENT_NOT_FOUND', // RESOURCE_NOT_FOUND = The user id does not exist |
  HALLOWEEN_WHEEL_MISCONFIGURED = 'HALLOWEEN_WHEEL_MISCONFIGURED', // SYSTEM_ERROR = Wheel weights or prize rows are invalid |

  // Events
  INSTRUCTOR_PROFILE_NOT_FOUND = 'INSTRUCTOR_PROFILE_NOT_FOUND', // RESOURCE_NOT_FOUND = Authenticated user has no instructor profile |
  EVENT_INSTRUCTOR_FORBIDDEN = 'EVENT_INSTRUCTOR_FORBIDDEN', // AUTHORIZATION_ERROR = User is not the assigned event instructor |
  EVENT_SOLD_OUT = 'EVENT_SOLD_OUT', // CONFLICT = Event or combo has no remaining seats |
  EVENT_ALREADY_REGISTERED = 'EVENT_ALREADY_REGISTERED', // CONFLICT = Student or partner already holds a seat |
  EVENT_INSTALLMENT_OPTION_INVALID = 'EVENT_INSTALLMENT_OPTION_INVALID', // VALIDATION_ERROR = The installment selection is not payable now |
  EVENT_COMBO_COMPONENTS_UNPUBLISHED = 'EVENT_COMBO_COMPONENTS_UNPUBLISHED', // VALIDATION_ERROR = Combo requires published component events |
  EVENT_MANUAL_PAYMENT_PAIR_NOT_SUPPORTED = 'EVENT_MANUAL_PAYMENT_PAIR_NOT_SUPPORTED', // VALIDATION_ERROR = Pair events cannot be paid on someone's behalf |

  // Event participant types (ADR-064)
  EVENT_USE_TICKET_PURCHASE = 'EVENT_USE_TICKET_PURCHASE', // ADR-064 participant types |
  EVENT_DIRECT_PRICE_WRITE = 'EVENT_DIRECT_PRICE_WRITE', // ADR-064 participant types |
  EVENT_PARTICIPANT_TYPE_NOT_FOUND = 'EVENT_PARTICIPANT_TYPE_NOT_FOUND', // ADR-064 participant types |
  EVENT_PARTICIPANT_TYPE_INVALID = 'EVENT_PARTICIPANT_TYPE_INVALID', // ADR-064 participant types |
  EVENT_PARTICIPANT_TYPE_UNSUPPORTED = 'EVENT_PARTICIPANT_TYPE_UNSUPPORTED', // ADR-064 participant types |
  EVENT_FEE_NOT_CONFIGURED = 'EVENT_FEE_NOT_CONFIGURED', // ADR-064 participant types |
  EVENT_PARTICIPANT_TYPE_CLOSED = 'EVENT_PARTICIPANT_TYPE_CLOSED', // ADR-064 participant types |
  EVENT_PARTICIPANT_TYPE_NOT_DELETABLE = 'EVENT_PARTICIPANT_TYPE_NOT_DELETABLE', // a type is deleted only in a draft without signups |
  EVENT_SALES_CLOSED = 'EVENT_SALES_CLOSED', // ADR-064 participant types |
  EVENT_SIGNUP_ALREADY_EXISTS = 'EVENT_SIGNUP_ALREADY_EXISTS', // ADR-064 participant types |
  EVENT_SIGNUP_NOT_FOUND = 'EVENT_SIGNUP_NOT_FOUND', // ADR-064 participant types |
  EVENT_SIGNUP_NOT_EDITABLE = 'EVENT_SIGNUP_NOT_EDITABLE', // ADR-064 participant types |
  EVENT_SIGNUP_FIELD_INVALID = 'EVENT_SIGNUP_FIELD_INVALID', // ADR-064 participant types |
  EVENT_ANSWER_FILE_TYPE_NOT_ALLOWED = 'EVENT_ANSWER_FILE_TYPE_NOT_ALLOWED', // ADR-064 file answers |
  EVENT_ANSWER_FILE_NOT_FOUND = 'EVENT_ANSWER_FILE_NOT_FOUND', // ADR-064 file answers |
  EVENT_FORM_FIELD_NOT_FOUND = 'EVENT_FORM_FIELD_NOT_FOUND', // ADR-064 file answers |
  EVENT_ANSWER_FILE_UPLOAD_NOT_CONFIGURED = 'EVENT_ANSWER_FILE_UPLOAD_NOT_CONFIGURED', // ADR-064 file answers |
  EVENT_ANSWER_FILE_UPLOAD_FAILED = 'EVENT_ANSWER_FILE_UPLOAD_FAILED', // ADR-064 file answers |
  EVENT_GROUP_MEMBER_EMAIL_DUPLICATED = 'EVENT_GROUP_MEMBER_EMAIL_DUPLICATED', // ADR-064 participant types |
  EVENT_FAMILY_MINOR_INVALID = 'EVENT_FAMILY_MINOR_INVALID', // ADR-064 participant types |
  EVENT_MINORS_NOT_ALLOWED = 'EVENT_MINORS_NOT_ALLOWED', // ADR-064 participant types |
  EVENT_TICKET_MINORS_LIMIT = 'EVENT_TICKET_MINORS_LIMIT', // ADR-064 participant types |
  EVENT_SIGNUP_TRANSITION_INVALID = 'EVENT_SIGNUP_TRANSITION_INVALID', // ADR-064 participant types |
  EVENT_TERMS_NOT_ACCEPTED = 'EVENT_TERMS_NOT_ACCEPTED', // ADR-064 participant types |
  EVENT_TERMS_VERSION_MISMATCH = 'EVENT_TERMS_VERSION_MISMATCH', // ADR-064 participant types |
  EVENT_TERMS_INVALID = 'EVENT_TERMS_INVALID', // ADR-064 participant types |
  EVENT_TERMS_UPLOAD_NOT_CONFIGURED = 'EVENT_TERMS_UPLOAD_NOT_CONFIGURED', // ADR-064 participant types |
  EVENT_TERMS_UPLOAD_FAILED = 'EVENT_TERMS_UPLOAD_FAILED', // ADR-064 participant types |
  EVENT_TICKET_EMAIL_TAKEN = 'EVENT_TICKET_EMAIL_TAKEN', // ADR-064 tickets |
  EVENT_TICKET_EMAIL_DUPLICATED = 'EVENT_TICKET_EMAIL_DUPLICATED', // ADR-064 tickets |
  EVENT_SIGNUP_ACT_NOT_FOUND = 'EVENT_SIGNUP_ACT_NOT_FOUND', // ADR-064 acts |
  EVENT_SIGNUP_ACT_NOT_REMOVABLE = 'EVENT_SIGNUP_ACT_NOT_REMOVABLE', // ADR-064 acts |
  EVENT_ACTS_CONFIG_LOCKED = 'EVENT_ACTS_CONFIG_LOCKED', // ADR-064 acts |
  EVENT_SCHEDULE_NOT_AVAILABLE = 'EVENT_SCHEDULE_NOT_AVAILABLE', // ADR-064 schedule |
  EVENT_SCHEDULE_ITEM_INVALID = 'EVENT_SCHEDULE_ITEM_INVALID', // ADR-064 schedule |
  EVENT_SCHEDULE_ACT_INVALID = 'EVENT_SCHEDULE_ACT_INVALID', // ADR-064 schedule |
  EVENT_SCHEDULE_ACT_DUPLICATE = 'EVENT_SCHEDULE_ACT_DUPLICATE', // ADR-064 schedule |
  EVENT_SCHEDULE_ACT_NOT_APPROVED = 'EVENT_SCHEDULE_ACT_NOT_APPROVED', // ADR-064 schedule |
  EVENT_SCHEDULE_PROGRESS_CHANGED = 'EVENT_SCHEDULE_PROGRESS_CHANGED', // ADR-064 schedule progress |
  EVENT_SCHEDULE_PROGRESS_INVALID = 'EVENT_SCHEDULE_PROGRESS_INVALID', // ADR-064 schedule progress |
  EVENT_PERSON_HAS_TICKET = 'EVENT_PERSON_HAS_TICKET', // ADR-064 one entry per person |
  ENTRY_LINK_INVALID = 'ENTRY_LINK_INVALID', // ADR-064 entry QR |
  ENTRY_LINK_REVOKED = 'ENTRY_LINK_REVOKED', // ADR-064 entry QR |
  ENTRY_LINK_EXPIRED = 'ENTRY_LINK_EXPIRED', // ADR-064 entry QR |
  ENTRY_PERSON_NOT_FOUND = 'ENTRY_PERSON_NOT_FOUND', // ADR-064 entry QR |
  ENTRY_WINDOW_CLOSED = 'ENTRY_WINDOW_CLOSED', // ADR-064 entry QR |
  ENTRY_NOT_ENTERABLE = 'ENTRY_NOT_ENTERABLE', // ADR-064 entry QR |
  ENTRY_NOT_VOIDABLE = 'ENTRY_NOT_VOIDABLE', // ADR-064 entry QR |
  ENTRY_WINDOW_INVALID = 'ENTRY_WINDOW_INVALID', // ADR-064 entry QR |
  EVENT_TICKET_MINORS_ONLY = 'EVENT_TICKET_MINORS_ONLY', // ADR-064 tickets |
  EVENT_TICKET_MINOR_ATTACHMENT_INVALID = 'EVENT_TICKET_MINOR_ATTACHMENT_INVALID', // ADR-064 tickets |
  EVENT_PURCHASE_NOT_FOUND = 'EVENT_PURCHASE_NOT_FOUND', // ADR-064 tickets |
  EVENT_PURCHASE_NOT_REPAYABLE = 'EVENT_PURCHASE_NOT_REPAYABLE', // ADR-064 tickets |
  // Events redesign (unified configuration)
  EVENT_NOT_FOUND = 'EVENT_NOT_FOUND', // events redesign |
  EVENT_TYPE_LABEL_REQUIRED = 'EVENT_TYPE_LABEL_REQUIRED', // events redesign |
  EVENT_TYPE_LABEL_NOT_FOUND = 'EVENT_TYPE_LABEL_NOT_FOUND', // events redesign |
  EVENT_TYPE_LABEL_NOT_OFFERED = 'EVENT_TYPE_LABEL_NOT_OFFERED', // events redesign |
  EVENT_TYPE_LABEL_DUPLICATED = 'EVENT_TYPE_LABEL_DUPLICATED', // events redesign |
  EVENT_CONFIGURATION_INVALID = 'EVENT_CONFIGURATION_INVALID', // events redesign |
  EVENT_CONFIGURATION_LOCKED = 'EVENT_CONFIGURATION_LOCKED', // events redesign |
  EVENT_INSTRUCTOR_REQUIRED = 'EVENT_INSTRUCTOR_REQUIRED', // events redesign |
  EVENT_VISIBILITY_UNSUPPORTED = 'EVENT_VISIBILITY_UNSUPPORTED', // events redesign |
  EVENT_INVITE_NOT_AVAILABLE = 'EVENT_INVITE_NOT_AVAILABLE', // events redesign |
  EVENT_LEGACY_CREATE_CLOSED = 'EVENT_LEGACY_CREATE_CLOSED', // events redesign |
  EVENT_DUPLICATE_UNSUPPORTED = 'EVENT_DUPLICATE_UNSUPPORTED', // events redesign |
  EVENT_PUBLISH_NO_ACTIVE_TYPE = 'EVENT_PUBLISH_NO_ACTIVE_TYPE', // events redesign |
  EVENT_SCHEDULE_REQUIRED = 'EVENT_SCHEDULE_REQUIRED', // events redesign |
  EVENT_FIELDS_LOCKED = 'EVENT_FIELDS_LOCKED', // events redesign |
  EVENT_COLLABORATION_WALLET_PAYMENTS = 'EVENT_COLLABORATION_WALLET_PAYMENTS', // ADR-089 |
  EVENT_REGISTRATION_OPTION_INVALID = 'EVENT_REGISTRATION_OPTION_INVALID', // events redesign |
  EVENT_REGISTRATION_OPTION_REQUIRED = 'EVENT_REGISTRATION_OPTION_REQUIRED', // events redesign |
  EVENT_REGISTRATION_OPTION_IN_USE = 'EVENT_REGISTRATION_OPTION_IN_USE', // events redesign |
  EVENT_PACKAGE_NOT_CONFIGURED = 'EVENT_PACKAGE_NOT_CONFIGURED', // events redesign |
  EVENT_GROUP_SIZE_INVALID = 'EVENT_GROUP_SIZE_INVALID', // events redesign |
  EVENT_PAYMENT_PLAN_INVALID = 'EVENT_PAYMENT_PLAN_INVALID', // events redesign |
  EVENT_PACKAGE_INVALID = 'EVENT_PACKAGE_INVALID', // events redesign |
  EVENT_TYPE_QUOTA_FULL = 'EVENT_TYPE_QUOTA_FULL', // events redesign |
  EVENT_INSTALLMENT_TRANSFER_ONLY = 'EVENT_INSTALLMENT_TRANSFER_ONLY', // events redesign |
  EVENT_FULL_ACCOUNT_REQUIRED = 'EVENT_FULL_ACCOUNT_REQUIRED', // events redesign |
  EVENT_PRIVATE_SELF_SIGNUP = 'EVENT_PRIVATE_SELF_SIGNUP', // events redesign |
  PARTNER_NOT_FOUND = 'PARTNER_NOT_FOUND', // events redesign |
  PARTNER_SELF_REFERENCE = 'PARTNER_SELF_REFERENCE', // events redesign |
  EVENT_SIGNUP_NOT_PAYABLE = 'EVENT_SIGNUP_NOT_PAYABLE', // events redesign |
  EVENT_SIGNUP_NOT_REFUNDABLE = 'EVENT_SIGNUP_NOT_REFUNDABLE', // events redesign |
  EVENT_FINISHED = 'EVENT_FINISHED', // CONFLICT = The event already happened: no online signups |
  EVENT_USE_ENROLLMENT = 'EVENT_USE_ENROLLMENT', // events redesign |
  EVENT_ENROLLMENT_INVALID = 'EVENT_ENROLLMENT_INVALID', // events redesign |
  EVENT_PROOF_KEY_INVALID = 'EVENT_PROOF_KEY_INVALID', // events redesign |
  EVENT_PROOF_NOT_FOUND = 'EVENT_PROOF_NOT_FOUND', // events redesign |
  PAYMENT_IDEMPOTENCY_CONFLICT = 'PAYMENT_IDEMPOTENCY_CONFLICT', // events redesign |
  EVENT_SIMPLE_REGISTRATION_DISABLED = 'EVENT_SIMPLE_REGISTRATION_DISABLED', // 400 = the type needs an account (guest checkout, ADR-062) |
  EVENT_GUEST_CHECKOUT_UNAVAILABLE = 'EVENT_GUEST_CHECKOUT_UNAVAILABLE', // 409 = the email's account is deactivated |
  GUEST_PASS_INVALID = 'GUEST_PASS_INVALID', // 401 = missing, unknown or expired guest pass |
  SIMPLE_REGISTRATION_TERMS_REQUIRED = 'SIMPLE_REGISTRATION_TERMS_REQUIRED', // 422 = Dansship terms and data policy not accepted |
  CLASS_RECOVERY_EMPTY_SELECTION = 'CLASS_RECOVERY_EMPTY_SELECTION', // VALIDATION_ERROR = No class or unused credit selected |
  CLASS_RECOVERY_NOT_RECOVERABLE = 'CLASS_RECOVERY_NOT_RECOVERABLE', // VALIDATION_ERROR = A selected class cannot be recovered |
  CLASS_RECOVERY_PAYMENT_PENDING = 'CLASS_RECOVERY_PAYMENT_PENDING', // CONFLICT = A class is already in an open recovery payment |
  CLASS_RECOVERY_INVALID_PAYMENT_METHOD = 'CLASS_RECOVERY_INVALID_PAYMENT_METHOD', // VALIDATION_ERROR = Transfer/QR or wallet only |
  CLASS_RECOVERY_NOT_FOUND = 'CLASS_RECOVERY_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown recovery |
  CLASS_RECOVERY_SETTINGS_INVALID = 'CLASS_RECOVERY_SETTINGS_INVALID', // VALIDATION_ERROR = Settings must be positive integers |
  REWARDS_INSUFFICIENT_POINTS = 'REWARDS_INSUFFICIENT_POINTS', // CONFLICT = Not enough points |
  REWARDS_COST_CHANGED = 'REWARDS_COST_CHANGED', // CONFLICT = The cost is not the one shown to the person |
  REWARDS_NOT_AVAILABLE = 'REWARDS_NOT_AVAILABLE', // CONFLICT = Sold out, not redeemable, or no class for this person |
  REWARDS_REDEMPTION_CLOSED = 'REWARDS_REDEMPTION_CLOSED', // CONFLICT = Already delivered or cancelled, or it is a class |
  REWARDS_REDEMPTION_NOT_FOUND = 'REWARDS_REDEMPTION_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown redemption |
  REWARDS_CLASS_NOT_FOUND = 'REWARDS_CLASS_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown or inactive class in the settings |
  REWARDS_CHALLENGE_NOT_FOUND = 'REWARDS_CHALLENGE_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown challenge |
  REWARDS_CHALLENGE_LOCKED = 'REWARDS_CHALLENGE_LOCKED', // CONFLICT = Already turned on: only the texts can change |
  REWARDS_CHALLENGE_FINISHED = 'REWARDS_CHALLENGE_FINISHED', // CONFLICT = The last day already passed |
  REWARDS_CHALLENGE_IMPOSSIBLE = 'REWARDS_CHALLENGE_IMPOSSIBLE', // CONFLICT = The dates have fewer weeks than the goal |
  REWARDS_ADJUSTMENT_NOT_ALLOWED = 'REWARDS_ADJUSTMENT_NOT_ALLOWED', // CONFLICT = A managed minor has no points |
  REWARDS_CLASS_PLAN_MISSING = 'REWARDS_CLASS_PLAN_MISSING', // CONFLICT = The system plan is not seeded |
  REWARDS_MEDAL_TYPE_NOT_FOUND = 'REWARDS_MEDAL_TYPE_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown medal type, or a level it does not have |
  REWARDS_MEDAL_TYPE_LOCKED = 'REWARDS_MEDAL_TYPE_LOCKED', // CONFLICT = An achievement uses it: its levels cannot change |
  REWARDS_ACHIEVEMENT_NOT_FOUND = 'REWARDS_ACHIEVEMENT_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown achievement |
  REWARDS_ACHIEVEMENT_LOCKED = 'REWARDS_ACHIEVEMENT_LOCKED', // CONFLICT = Already turned on: what it counts cannot change |
  REWARDS_ACHIEVEMENT_INVALID = 'REWARDS_ACHIEVEMENT_INVALID', // CONFLICT = Its values do not go together |
  APP_VERSION_STORE_URL_REQUIRED = 'APP_VERSION_STORE_URL_REQUIRED', // CONFLICT = There is no store address yet |
  APP_VERSION_STORE_URL_INVALID = 'APP_VERSION_STORE_URL_INVALID', // CONFLICT = Not an address of the platform's store |
  APP_VERSION_NOT_SEEN = 'APP_VERSION_NOT_SEEN', // CONFLICT = Nobody has opened that version |
  APP_VERSION_ALREADY_REQUIRED = 'APP_VERSION_ALREADY_REQUIRED', // CONFLICT = That version, or a newer one, is already the minimum |
  APP_VERSION_DEADLINE_PAST = 'APP_VERSION_DEADLINE_PAST', // CONFLICT = The deadline is before today |
  CLASS_FEEDBACK_NOT_ELIGIBLE = 'CLASS_FEEDBACK_NOT_ELIGIBLE', // VALIDATION_ERROR = The attendee cannot rate this class (not attended, cancelled, no instructor, out of the 15-day window or already rated) |
  CLASS_FEEDBACK_ALREADY_SUBMITTED = 'CLASS_FEEDBACK_ALREADY_SUBMITTED', // CONFLICT = The attendee already rated this class |
  INVOICE_PAYMENT_NOT_FOUND = 'INVOICE_PAYMENT_NOT_FOUND',
  INVOICE_NOT_FOUND = 'INVOICE_NOT_FOUND',
  INVOICE_EXCLUSION_NOT_FOUND = 'INVOICE_EXCLUSION_NOT_FOUND',
  INVOICE_PAYMENT_ALREADY_INVOICED = 'INVOICE_PAYMENT_ALREADY_INVOICED',
  INVOICE_PAYMENT_EXCLUDED = 'INVOICE_PAYMENT_EXCLUDED',
  INVOICE_NUMBER_TAKEN = 'INVOICE_NUMBER_TAKEN',
  INVOICE_ALREADY_VOIDED = 'INVOICE_ALREADY_VOIDED',
  INVOICE_PAYMENTS_OF_SEVERAL_PEOPLE = 'INVOICE_PAYMENTS_OF_SEVERAL_PEOPLE',
  INVOICE_PAYMENT_REPEATED = 'INVOICE_PAYMENT_REPEATED',
  INVOICE_ADJUSTMENT_NOTE_REQUIRED = 'INVOICE_ADJUSTMENT_NOTE_REQUIRED',
  INVOICE_BUYER_DOCUMENT_REQUIRED = 'INVOICE_BUYER_DOCUMENT_REQUIRED',
  INVOICE_DATE_IN_FUTURE = 'INVOICE_DATE_IN_FUTURE',
  ACTING_FOR_FORBIDDEN = 'ACTING_FOR_FORBIDDEN', // AUTHORIZATION_ERROR = The requester is not the active guardian of that person |
  SUBSCRIPTION_NOT_FOUND = 'SUBSCRIPTION_NOT_FOUND', // RESOURCE_NOT_FOUND = The subscription does not exist, or it belongs to someone else |
  SUBSCRIPTION_FREEZE_NOT_ACTIVE = 'SUBSCRIPTION_FREEZE_NOT_ACTIVE', // CONFLICT = Only a current active subscription can be paused |
  SUBSCRIPTION_FREEZE_NOT_STARTED = 'SUBSCRIPTION_FREEZE_NOT_STARTED', // CONFLICT = The subscription has not started |
  SUBSCRIPTION_FREEZE_NO_CREDITS = 'SUBSCRIPTION_FREEZE_NO_CREDITS', // CONFLICT = There are no ordinary classes left to pause |
  SUBSCRIPTION_FREEZE_NOT_ALLOWED = 'SUBSCRIPTION_FREEZE_NOT_ALLOWED', // CONFLICT = This purchase does not include a pause |
  SUBSCRIPTION_FREEZE_LIMIT_REACHED = 'SUBSCRIPTION_FREEZE_LIMIT_REACHED', // CONFLICT = The purchase already used its pauses |
  SUBSCRIPTION_FREEZE_REACTIVATED = 'SUBSCRIPTION_FREEZE_REACTIVATED', // CONFLICT = A reactivated plan cannot be paused |
  SUBSCRIPTION_FREEZE_DAYS = 'SUBSCRIPTION_FREEZE_DAYS', // CONFLICT = The number of days is outside the purchase limit |
  SUBSCRIPTION_FREEZE_BOOKINGS = 'SUBSCRIPTION_FREEZE_BOOKINGS', // CONFLICT = Bookings during the pause; details list them |
  SUBSCRIPTION_FREEZE_OWN_DEADLINE = 'SUBSCRIPTION_FREEZE_OWN_DEADLINE', // CONFLICT = Bonus or recovered classes with their own deadline are still unused |
  SUBSCRIPTION_FREEZE_RECOVERY_PENDING = 'SUBSCRIPTION_FREEZE_RECOVERY_PENDING', // CONFLICT = A class-recovery payment for this plan is still in review |
  SUBSCRIPTION_FREEZE_START_DATE = 'SUBSCRIPTION_FREEZE_START_DATE', // CONFLICT = The first day is before today or after the plan's last day |
  SUBSCRIPTION_FREEZE_ALREADY_SCHEDULED = 'SUBSCRIPTION_FREEZE_ALREADY_SCHEDULED', // CONFLICT = A freeze is already scheduled |
  SUBSCRIPTION_FREEZE_NOT_SCHEDULED = 'SUBSCRIPTION_FREEZE_NOT_SCHEDULED', // CONFLICT = There is no scheduled freeze to change or cancel |
  SUBSCRIPTION_NOT_FROZEN = 'SUBSCRIPTION_NOT_FROZEN', // CONFLICT = The subscription is not frozen |

  // Deleting an account (ADR-096)
  ACCOUNT_DELETION_TERMS_REQUIRED = 'ACCOUNT_DELETION_TERMS_REQUIRED',
  ACCOUNT_DELETION_ALREADY_REQUESTED = 'ACCOUNT_DELETION_ALREADY_REQUESTED',
  ACCOUNT_DELETION_FILES_FAILED = 'ACCOUNT_DELETION_FILES_FAILED',
  ACCOUNT_DELETION_NOT_CONFIGURED = 'ACCOUNT_DELETION_NOT_CONFIGURED',
  ACCOUNT_DELETION_NOT_FOUND = 'ACCOUNT_DELETION_NOT_FOUND',
  ACCOUNT_DELETION_ALREADY_RESOLVED = 'ACCOUNT_DELETION_ALREADY_RESOLVED',
  ACCOUNT_DELETION_STILL_PENDING = 'ACCOUNT_DELETION_STILL_PENDING',
  ACCOUNT_DELETION_MATTERS_NOT_CONFIRMED = 'ACCOUNT_DELETION_MATTERS_NOT_CONFIRMED',
  ACCOUNT_DELETION_NOTE_REQUIRED = 'ACCOUNT_DELETION_NOTE_REQUIRED',
  ACCOUNT_DELETED = 'ACCOUNT_DELETED', // CONFLICT = A deleted account cannot be reactivated or edited |
}
/* eslint-enable */

export interface DansshipResponseError {
  category: DANSSHIP_ERROR_CATEGORY;
  error_code: DANSSHIP_ERROR_CODE;
  message: string;
  status: number;
  timestamp: string;
  path: string;
  details: {
    next_action: string;
    resend_verification_endpoint: string;
  };
  request_id: string | null;
  trace_id: string | null;
}

export class DansshipAPIError extends HttpClientError<DansshipResponseError> {
  constructor(
    readonly body: DansshipResponseError,
    readonly status: number,
    readonly message: string = 'Unexpected error occurred',
    readonly error?: unknown,
  ) {
    super(body, status, `[DansshipAPIError]: ${message}`, error);

    if (error instanceof Error) {
      this.stack = error.stack ?? '';
    }
  }
}

export type TransportFailureKind = 'aborted' | 'offline' | 'network' | 'timeout';

export class DansshipTransportError extends Error {
  readonly status = 0;

  readonly kind: TransportFailureKind;

  readonly method: string;

  readonly path: string;

  constructor(kind: TransportFailureKind, method: string, path: string, cause: unknown) {
    super(cause instanceof Error ? cause.message : 'Request failed before an HTTP response', { cause });
    this.name = 'DansshipTransportError';
    this.kind = kind;
    this.method = method;
    this.path = path;
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function readErrorName(error: unknown): string {
  if (typeof error !== 'object' || error === null || !('name' in error)) {
    return '';
  }

  return typeof error.name === 'string' ? error.name : '';
}

export function isAbortFailure(error: unknown): boolean {
  return readErrorName(error) === 'AbortError';
}

export function isTimeoutFailure(error: unknown): boolean {
  return readErrorName(error) === 'TimeoutError';
}

export function isDansshipTransportError(error: unknown): error is DansshipTransportError {
  return error instanceof DansshipTransportError;
}

/**
 * Turns a failure that never received an HTTP response into a typed error.
 * HTTP client errors and stale chunk loads are left untouched.
 */
export function toDansshipTransportError(error: unknown, method: string, path: string): DansshipTransportError | null {
  if (error instanceof DansshipTransportError) {
    return error;
  }

  if (isDynamicImportError(error) || error instanceof HttpClientError) {
    return null;
  }

  let kind: TransportFailureKind = 'network';

  if (isTimeoutFailure(error)) {
    kind = 'timeout';
  } else if (isAbortFailure(error)) {
    kind = 'aborted';
  } else if (isBrowserOffline()) {
    kind = 'offline';
  }

  return new DansshipTransportError(kind, method, path, error);
}

export async function getResponseError(response: Response, message: string) {
  const body = (await response.json()) as DansshipResponseError;

  return new DansshipAPIError(body, response.status, body.message ?? message);
}

const SKIP_API_ERROR_CODES = new Set<DANSSHIP_ERROR_CODE>([
  DANSSHIP_ERROR_CODE.MERCH_TOTAL_CHANGED,
  DANSSHIP_ERROR_CODE.UNAUTHORIZED,
  DANSSHIP_ERROR_CODE.EMAIL_NOT_VERIFIED,
  DANSSHIP_ERROR_CODE.TEMP_PASSWORD_EXPIRED,
  DANSSHIP_ERROR_CODE.PASSWORD_CHANGE_REQUIRED,
  DANSSHIP_ERROR_CODE.TOO_MANY_REQUESTS,
  DANSSHIP_ERROR_CODE.AUTH_TOKEN_EXPIRED,
  DANSSHIP_ERROR_CODE.AUTH_TOKEN_INVALID,
  DANSSHIP_ERROR_CODE.AUTH_TOKEN_MISSING,
  DANSSHIP_ERROR_CODE.AUTH_OTP_ATTEMPTS_EXCEEDED,
  DANSSHIP_ERROR_CODE.AUTH_OTP_INVALID,
  DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL,
  DANSSHIP_ERROR_CODE.CLASS_FULL,
  DANSSHIP_ERROR_CODE.BOOKING_TIME_OVERLAP,
  DANSSHIP_ERROR_CODE.BOOKING_CLASS_GROUP_NOT_COVERED,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_NOT_ELIGIBLE,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_NOT_STARTED,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_EXPIRED,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_FROZEN,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_FREEZE_SCHEDULED,
  DANSSHIP_ERROR_CODE.BOOKING_LATE_JOIN_CLOSED,
  DANSSHIP_ERROR_CODE.BOOKING_INSTRUCTOR_OWN_CLASS,
  DANSSHIP_ERROR_CODE.BOOKING_INSTRUCTOR_TEACHING_OVERLAP,
  DANSSHIP_ERROR_CODE.BOOKING_ALREADY_BOOKED,
  DANSSHIP_ERROR_CODE.CLASS_SEAT_ALERT_CLASS_NOT_FULL,
  DANSSHIP_ERROR_CODE.CLASS_SEAT_ALERT_CLOSED,
  DANSSHIP_ERROR_CODE.BOOKING_CLASS_CANCELLED,
  DANSSHIP_ERROR_CODE.BOOKING_NOT_CANCELLABLE,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_NOT_ELIGIBLE,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_COMPANION_NOT_FOUND,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_SELF_REFERENCE,
  DANSSHIP_ERROR_CODE.MANAGED_ACCOUNT_RESTRICTED,
  DANSSHIP_ERROR_CODE.MANAGED_ACCOUNT_INACTIVE,
  DANSSHIP_ERROR_CODE.MANAGED_NO_ACTIVE_GUARDIAN,
  DANSSHIP_ERROR_CODE.MANAGED_AGE_RANGE,
  DANSSHIP_ERROR_CODE.ACTING_FOR_FORBIDDEN,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_WEEK_NOT_FOUND,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_DATE_OUTSIDE_WEEK,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_DATE_IN_PAST,
  DANSSHIP_ERROR_CODE.TWO_FOR_ONE_WEEK_LOCKED,
  DANSSHIP_ERROR_CODE.VALIDATION_FAILED,
  DANSSHIP_ERROR_CODE.FORBIDDEN,
  DANSSHIP_ERROR_CODE.PERMISSION_DENIED,
  DANSSHIP_ERROR_CODE.ONBOARDING_REQUIRED,
  DANSSHIP_ERROR_CODE.ACCOUNT_CLAIM_LINK_INVALID,
  DANSSHIP_ERROR_CODE.ACCOUNT_CLAIM_LINK_USED,
  DANSSHIP_ERROR_CODE.ACCOUNT_CLAIM_REQUIRED,
  DANSSHIP_ERROR_CODE.ONBOARDING_STEP_INVALID,
  DANSSHIP_ERROR_CODE.SCHEDULE_ROOM_OVERLAP_CONFLICT,
  DANSSHIP_ERROR_CODE.SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_SCHEDULE_CONFLICT,
  DANSSHIP_ERROR_CODE.AGENDA_ROOM_OCCUPANCY_CONFLICT,
  DANSSHIP_ERROR_CODE.SCHEDULE_OVERLAP_CONFLICT,
  DANSSHIP_ERROR_CODE.SCHEDULE_RESOURCE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.INVALID_SCHEDULE_STATE,
  DANSSHIP_ERROR_CODE.SCHEDULE_CANCEL_NOTE_REQUIRED,
  DANSSHIP_ERROR_CODE.SCHEDULE_CLASS_ALREADY_BILLED,
  DANSSHIP_ERROR_CODE.SCHEDULE_CLASS_CREDITS_MUST_BE_RETURNED,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_NAME_TAKEN,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_ACTIVE,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_ACTIVATION_CONFLICT,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_CLASS_NOT_FOUND,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_CLASS_INVALID,
  DANSSHIP_ERROR_CODE.SCHEDULE_TEMPLATE_EMPTY,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_NOT_FUTURE,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_DRAFT_NOT_EMPTY,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_ALREADY_PUBLISHED,
  DANSSHIP_ERROR_CODE.SCHEDULE_WEEK_CHANGED,
  DANSSHIP_ERROR_CODE.SCHEDULE_PENDING_CLASS_NOT_FOUND,
  DANSSHIP_ERROR_CODE.SCHEDULE_SPECIAL_DATE_PAST,
  DANSSHIP_ERROR_CODE.SCHEDULE_CALENDAR_INVALID_RANGE,
  DANSSHIP_ERROR_CODE.SCHEDULE_HOLIDAY_RULE_INVALID,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_LEAD_TIME_REQUIRED,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_REQUEST,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SLOT_CONFLICT,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_NOT_ENOUGH_UNITS,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SPLIT_NOT_AVAILABLE,
  DANSSHIP_ERROR_CODE.DUO_SELF_REFERENCE,
  DANSSHIP_ERROR_CODE.DUO_NOT_AVAILABLE,
  DANSSHIP_ERROR_CODE.DUO_PLAN_NOT_ELIGIBLE,
  DANSSHIP_ERROR_CODE.DUO_DISCOUNT_NOT_ALLOWED,
  DANSSHIP_ERROR_CODE.DUO_GIFT_COMBINATION,
  DANSSHIP_ERROR_CODE.DUO_INVALID_PARTNER_EMAIL,
  DANSSHIP_ERROR_CODE.QUARTERLY_DUO_COMBINATION,
  DANSSHIP_ERROR_CODE.PROMOTION_TERMS_NOT_ACCEPTED,
  DANSSHIP_ERROR_CODE.PROMOTION_TERMS_VERSION_MISMATCH,
  DANSSHIP_ERROR_CODE.PROMOTION_TERMS_INVALID,
  DANSSHIP_ERROR_CODE.BENEFIT_WINDOW_TERMS_NOT_SUPPORTED,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PROFILE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_INSTRUCTOR_FORBIDDEN,
  DANSSHIP_ERROR_CODE.EVENT_SOLD_OUT,
  DANSSHIP_ERROR_CODE.EVENT_ALREADY_REGISTERED,
  DANSSHIP_ERROR_CODE.EVENT_INSTALLMENT_OPTION_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_COMBO_COMPONENTS_UNPUBLISHED,
  DANSSHIP_ERROR_CODE.EVENT_MANUAL_PAYMENT_PAIR_NOT_SUPPORTED,
  DANSSHIP_ERROR_CODE.EVENT_USE_TICKET_PURCHASE,
  DANSSHIP_ERROR_CODE.EVENT_DIRECT_PRICE_WRITE,
  DANSSHIP_ERROR_CODE.EVENT_PARTICIPANT_TYPE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_PARTICIPANT_TYPE_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_PARTICIPANT_TYPE_UNSUPPORTED,
  DANSSHIP_ERROR_CODE.EVENT_FEE_NOT_CONFIGURED,
  DANSSHIP_ERROR_CODE.EVENT_PARTICIPANT_TYPE_CLOSED,
  DANSSHIP_ERROR_CODE.EVENT_PARTICIPANT_TYPE_NOT_DELETABLE,
  DANSSHIP_ERROR_CODE.EVENT_SALES_CLOSED,
  DANSSHIP_ERROR_CODE.EVENT_FINISHED,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_ALREADY_EXISTS,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_NOT_EDITABLE,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_FIELD_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_ANSWER_FILE_TYPE_NOT_ALLOWED,
  DANSSHIP_ERROR_CODE.EVENT_ANSWER_FILE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_FORM_FIELD_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_ANSWER_FILE_UPLOAD_NOT_CONFIGURED,
  DANSSHIP_ERROR_CODE.EVENT_ANSWER_FILE_UPLOAD_FAILED,
  DANSSHIP_ERROR_CODE.EVENT_GROUP_MEMBER_EMAIL_DUPLICATED,
  DANSSHIP_ERROR_CODE.EVENT_FAMILY_MINOR_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_MINORS_NOT_ALLOWED,
  DANSSHIP_ERROR_CODE.EVENT_TICKET_MINORS_LIMIT,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_TRANSITION_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_TERMS_NOT_ACCEPTED,
  DANSSHIP_ERROR_CODE.EVENT_TERMS_VERSION_MISMATCH,
  DANSSHIP_ERROR_CODE.EVENT_TERMS_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_TERMS_UPLOAD_FAILED,
  DANSSHIP_ERROR_CODE.EVENT_TICKET_EMAIL_TAKEN,
  DANSSHIP_ERROR_CODE.EVENT_TICKET_EMAIL_DUPLICATED,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_ACT_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_SIGNUP_ACT_NOT_REMOVABLE,
  DANSSHIP_ERROR_CODE.EVENT_ACTS_CONFIG_LOCKED,
  DANSSHIP_ERROR_CODE.EVENT_SCHEDULE_NOT_AVAILABLE,
  DANSSHIP_ERROR_CODE.EVENT_SCHEDULE_ITEM_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_SCHEDULE_ACT_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_SCHEDULE_ACT_DUPLICATE,
  DANSSHIP_ERROR_CODE.EVENT_SCHEDULE_ACT_NOT_APPROVED,
  DANSSHIP_ERROR_CODE.EVENT_PERSON_HAS_TICKET,
  DANSSHIP_ERROR_CODE.ENTRY_LINK_INVALID,
  DANSSHIP_ERROR_CODE.ENTRY_LINK_REVOKED,
  DANSSHIP_ERROR_CODE.ENTRY_LINK_EXPIRED,
  DANSSHIP_ERROR_CODE.ENTRY_PERSON_NOT_FOUND,
  DANSSHIP_ERROR_CODE.ENTRY_WINDOW_CLOSED,
  DANSSHIP_ERROR_CODE.ENTRY_NOT_ENTERABLE,
  DANSSHIP_ERROR_CODE.ENTRY_NOT_VOIDABLE,
  DANSSHIP_ERROR_CODE.ENTRY_WINDOW_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_TICKET_MINORS_ONLY,
  DANSSHIP_ERROR_CODE.EVENT_TICKET_MINOR_ATTACHMENT_INVALID,
  DANSSHIP_ERROR_CODE.EVENT_PURCHASE_NOT_FOUND,
  DANSSHIP_ERROR_CODE.EVENT_PURCHASE_NOT_REPAYABLE,
  DANSSHIP_ERROR_CODE.EVENT_SIMPLE_REGISTRATION_DISABLED,
  DANSSHIP_ERROR_CODE.EVENT_GUEST_CHECKOUT_UNAVAILABLE,
  DANSSHIP_ERROR_CODE.SIMPLE_REGISTRATION_TERMS_REQUIRED,
  DANSSHIP_ERROR_CODE.GUEST_PASS_INVALID,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_DOCUMENT_NOT_CONFIRMED,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_NO_NEW_CLASSES,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_PREVIOUS_CUT_NOT_CONFIRMED,
  DANSSHIP_ERROR_CODE.PAYMENT_ASSIGNMENT_OVERLAP,
  DANSSHIP_ERROR_CODE.PAYMENT_MONTH_CUTS_INVALID,
  DANSSHIP_ERROR_CODE.PAYMENT_MONTH_CUTS_IN_USE,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_NO_PENDING_EXTRAS,
  DANSSHIP_ERROR_CODE.SOCIAL_SECURITY_PROOF_NOT_REQUESTED,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_TERMS_REQUIRED,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_ALREADY_REQUESTED,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_NOT_FOUND,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_ALREADY_RESOLVED,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_STILL_PENDING,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_MATTERS_NOT_CONFIRMED,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETION_NOTE_REQUIRED,
  DANSSHIP_ERROR_CODE.ACCOUNT_DELETED,
]);

/** Generic codes that are an expected answer only on one endpoint: `METHOD path` → codes. */
const EXPECTED_ENDPOINT_ERROR_CODES: Record<string, ReadonlySet<DANSSHIP_ERROR_CODE>> = {
  // The only 400 of the signup is an email that already has an account; the form explains it.
  'POST /auth/signup': new Set([DANSSHIP_ERROR_CODE.BAD_REQUEST]),
};

function isExpectedApiError(error: DansshipAPIError, method: string, pathTemplate: string): boolean {
  const code = error.body.error_code;

  return (
    SKIP_API_ERROR_CODES.has(code) || Boolean(EXPECTED_ENDPOINT_ERROR_CODES[`${method} ${pathTemplate}`]?.has(code))
  );
}

export async function logger({ state, response, request, urlParams, buildURL }: LoggerParams) {
  if (state !== RequestState.REJECTED) {
    return;
  }

  // eslint-disable-next-line no-console
  console.error(response);

  const rejected = response as { status?: number; error?: unknown } | null;
  const error = rejected?.error;
  const status = rejected?.status ?? (error instanceof DansshipAPIError ? error.status : undefined);

  const method = (request.method ?? 'GET').toUpperCase();
  const pathTemplate = toPathTemplate(urlParams.path || buildURL.pathname);

  if (error instanceof DansshipAPIError && isExpectedApiError(error, method, pathTemplate)) {
    addBreadcrumb({
      category: 'api.expected_error',
      message: error.body.error_code,
      level: 'info',
      data: { status, path: error.body.path },
    });

    return;
  }

  const errorCode = error instanceof DansshipAPIError ? error.body.error_code : 'unknown';

  withScope(scope => {
    scope.setTag('http.method', method);
    scope.setTag('http.path', pathTemplate);
    scope.setFingerprint(['api-error', method, pathTemplate, String(status ?? 'unknown'), errorCode]);

    if (status !== undefined) {
      scope.setTag('http.status_code', String(status));
    }

    if (error instanceof DansshipAPIError) {
      scope.setTag('error_code', error.body.error_code);

      if (error.body.request_id) {
        scope.setTag('request_id', error.body.request_id);
      }

      if (error.body.trace_id) {
        scope.setTag('trace_id', error.body.trace_id);
      }

      captureException(error);

      return;
    }

    captureException(error instanceof Error ? error : new Error('API request rejected'));
  });
}
