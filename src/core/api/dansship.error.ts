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
  AUTH_OTP_INVALID = 'AUTH_OTP_INVALID', // VALIDATION_ERROR = Password-reset OTP is invalid, expired, or already used |
  GOOGLE_AUTH_NOT_ALLOWED_FOR_ADMIN = 'GOOGLE_AUTH_NOT_ALLOWED_FOR_ADMIN',
  GOOGLE_EMAIL_NOT_VERIFIED = 'GOOGLE_EMAIL_NOT_VERIFIED',
  GOOGLE_ACCOUNT_CONFLICT = 'GOOGLE_ACCOUNT_CONFLICT',
  GOOGLE_TOKEN_INVALID = 'GOOGLE_TOKEN_INVALID',
  GOOGLE_OAUTH_NOT_CONFIGURED = 'GOOGLE_OAUTH_NOT_CONFIGURED',
  PERMISSION_DENIED = 'PERMISSION_DENIED', // AUTHORIZATION_ERROR = User lacks required permission for the action/resource |

  // Onboarding & Onboarding Flows
  ONBOARDING_REQUIRED = 'ONBOARDING_REQUIRED', // AUTHORIZATION_ERROR = User has not completed required onboarding steps |
  ONBOARDING_STEP_INVALID = 'ONBOARDING_STEP_INVALID', // VALIDATION_ERROR = Onboarding step payload is invalid |
  ONBOARDING_UPLOAD_PURPOSE_NOT_ALLOWED = 'ONBOARDING_UPLOAD_PURPOSE_NOT_ALLOWED', // VALIDATION_ERROR = Upload purpose not allowed for this user |

  // Schedules & Agenda
  SCHEDULE_RESOURCE_NOT_FOUND = 'SCHEDULE_RESOURCE_NOT_FOUND', // RESOURCE_NOT_FOUND = Schedule week or scheduled class not found |
  SCHEDULE_OVERLAP_CONFLICT = 'SCHEDULE_OVERLAP_CONFLICT', // CONFLICT = Generic schedule overlap (see `details.conflict_type` for specifics) |
  SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT = 'SCHEDULE_INSTRUCTOR_OVERLAP_CONFLICT', // CONFLICT = Instructor has another class during the same time slot |
  SCHEDULE_ROOM_OVERLAP_CONFLICT = 'SCHEDULE_ROOM_OVERLAP_CONFLICT', // CONFLICT = Room is booked for another class during the same time slot |
  INVALID_SCHEDULE_STATE = 'INVALID_SCHEDULE_STATE', // BUSINESS_RULE_VIOLATION = Schedule state transition is invalid (e.g., can only edit unpublished schedules) |
  SCHEDULE_CANCEL_NOTE_REQUIRED = 'SCHEDULE_CANCEL_NOTE_REQUIRED', // BUSINESS_RULE_VIOLATION = Cancelling a class that already started requires a cancellation note |
  SCHEDULE_CLASS_ALREADY_BILLED = 'SCHEDULE_CLASS_ALREADY_BILLED', // CONFLICT = Class is in an issued instructor payment document; void it before cancelling |
  AGENDA_INVALID_RANGE = 'AGENDA_INVALID_RANGE', // VALIDATION_ERROR = Invalid date range for agenda query (e.g., start_date > end_date) |
  AGENDA_ROOM_OCCUPANCY_CONFLICT = 'AGENDA_ROOM_OCCUPANCY_CONFLICT', // CONFLICT = Room occupancy rule violation (cross-domain scheduling conflict) |
  INSTRUCTOR_SCHEDULE_CONFLICT = 'INSTRUCTOR_SCHEDULE_CONFLICT', // CONFLICT = Instructor is already in an overlapping class or event session |
  SCHEDULE_WEEK_COPY_CONFLICT = 'SCHEDULE_WEEK_COPY_CONFLICT', // CONFLICT = Week copy created nothing; every class conflicted. See details.conflicting_classes |
  SCHEDULE_WEEK_COPY_DESTINATION_NOT_EMPTY = 'SCHEDULE_WEEK_COPY_DESTINATION_NOT_EMPTY', // CONFLICT = Next week already has classes; copy does not merge |
  SCHEDULE_WEEK_COPY_EMPTY_SOURCE = 'SCHEDULE_WEEK_COPY_EMPTY_SOURCE', // VALIDATION_ERROR = Source week has no classes to copy |
  SCHEDULE_WEEK_COPY_AMBIGUOUS_SLOT = 'SCHEDULE_WEEK_COPY_AMBIGUOUS_SLOT', // VALIDATION_ERROR = Multiple active classes in the same copy slot |
  SCHEDULE_WEEK_COPY_INVALID_SOURCE = 'SCHEDULE_WEEK_COPY_INVALID_SOURCE', // VALIDATION_ERROR = Source week cannot be copied onto itself |

  // Bookings
  CLASS_FULL = 'CLASS_FULL',
  BOOKING_NOT_FOUND = 'BOOKING_NOT_FOUND', // RESOURCE_NOT_FOUND = Booking does not exist |
  SCHEDULED_CLASS_NOT_FOUND = 'SCHEDULED_CLASS_NOT_FOUND', // RESOURCE_NOT_FOUND = Scheduled class is not available for booking |
  BOOKING_CLASS_FULL = 'BOOKING_CLASS_FULL', // CONFLICT = Class is at full capacity |
  BOOKING_TIME_OVERLAP = 'BOOKING_TIME_OVERLAP', // CONFLICT = Student already has a booking during the proposed time slot |
  BOOKING_SUBSCRIPTION_NOT_ELIGIBLE = 'BOOKING_SUBSCRIPTION_NOT_ELIGIBLE', // VALIDATION_ERROR = Student's subscription plan does not support this class or resource |
  BOOKING_SUBSCRIPTION_NOT_STARTED = 'BOOKING_SUBSCRIPTION_NOT_STARTED', // VALIDATION_ERROR = Class is before the plan start date |
  BOOKING_SUBSCRIPTION_EXPIRED = 'BOOKING_SUBSCRIPTION_EXPIRED', // VALIDATION_ERROR = Class is after the plan expiration date |
  BOOKING_CLASS_GROUP_NOT_COVERED = 'BOOKING_CLASS_GROUP_NOT_COVERED', // VALIDATION_ERROR = Active subscription does not cover this class group |
  BOOKING_POLICY_NOT_FOUND = 'BOOKING_POLICY_NOT_FOUND', // RESOURCE_NOT_FOUND = Booking policy configuration does not exist |
  BOOKING_LATE_JOIN_CLOSED = 'BOOKING_LATE_JOIN_CLOSED', // VALIDATION_ERROR = Class late-join window has closed |
  BOOKING_INSTRUCTOR_OWN_CLASS = 'BOOKING_INSTRUCTOR_OWN_CLASS', // VALIDATION_ERROR = Instructor cannot book the class they are assigned to teach |
  BOOKING_INSTRUCTOR_TEACHING_OVERLAP = 'BOOKING_INSTRUCTOR_TEACHING_OVERLAP', // VALIDATION_ERROR = Instructor cannot book a class that overlaps a teaching assignment |
  BOOKING_ALREADY_BOOKED = 'BOOKING_ALREADY_BOOKED', // VALIDATION_ERROR = The user already has a booking for this class |
  BOOKING_CLASS_CANCELLED = 'BOOKING_CLASS_CANCELLED', // VALIDATION_ERROR = Class is cancelled and cannot be reopened for retroactive attendance |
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
  INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED = 'INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED', // VALIDATION_ERROR = A regular instructor cannot generate a cuenta de cobro for the current or future month |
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
  STUDIO_RENTAL_REQUEST_NOT_FOUND = 'STUDIO_RENTAL_REQUEST_NOT_FOUND', // RESOURCE_NOT_FOUND = Studio rental request does not exist |
  STUDIO_RENTAL_INVALID_REQUEST = 'STUDIO_RENTAL_INVALID_REQUEST', // VALIDATION_ERROR = Studio rental request payload is invalid |
  STUDIO_RENTAL_LEAD_TIME_REQUIRED = 'STUDIO_RENTAL_LEAD_TIME_REQUIRED', // VALIDATION_ERROR = Rentals require at least 24h lead time |
  STUDIO_RENTAL_INVALID_AVAILABILITY_RANGE = 'STUDIO_RENTAL_INVALID_AVAILABILITY_RANGE', // VALIDATION_ERROR = Invalid date/time range for availability check |
  STUDIO_RENTAL_SLOT_CONFLICT = 'STUDIO_RENTAL_SLOT_CONFLICT', // CONFLICT = Selected time slot conflicts with another rental or blocked time |
  STUDIO_RENTAL_OUTSIDE_AVAILABILITY = 'STUDIO_RENTAL_OUTSIDE_AVAILABILITY', // CONFLICT = Selected time is outside configured rental availability windows |
  STUDIO_RENTAL_PAYMENT_CONFLICT = 'STUDIO_RENTAL_PAYMENT_CONFLICT', // CONFLICT = Payment issue prevents rental confirmation |
  STUDIO_RENTAL_INVALID_STATE_TRANSITION = 'STUDIO_RENTAL_INVALID_STATE_TRANSITION', // CONFLICT = Rental state transition is invalid (e.g., cannot cancel after payment is submitted) |
  INTERNAL_RESERVED_USE_INVALID_REQUEST = 'INTERNAL_RESERVED_USE_INVALID_REQUEST', // VALIDATION_ERROR = Internal reserved-use booking request is invalid |
  INTERNAL_RESERVED_USE_NOT_FOUND = 'INTERNAL_RESERVED_USE_NOT_FOUND', // RESOURCE_NOT_FOUND = Internal reserved-use booking does not exist |

  // Products & Inventory (Merch Store)
  PRODUCT_NOT_FOUND = 'PRODUCT_NOT_FOUND', // RESOURCE_NOT_FOUND = Product does not exist |
  DUPLICATE_SKU = 'DUPLICATE_SKU', // CONFLICT = Product SKU already exists in catalog |
  MERCH_IMAGE_UPLOAD_NOT_CONFIGURED = 'MERCH_IMAGE_UPLOAD_NOT_CONFIGURED', // SYSTEM_ERROR = Image upload service is not configured |
  MERCH_IMAGE_UPLOAD_FAILED = 'MERCH_IMAGE_UPLOAD_FAILED', // SYSTEM_ERROR = Product image upload failed |
  ORDER_NOT_FOUND = 'ORDER_NOT_FOUND', // RESOURCE_NOT_FOUND = Merch order does not exist |
  INVALID_ORDER_ITEMS = 'INVALID_ORDER_ITEMS', // VALIDATION_ERROR = Order items list is empty or invalid |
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
  EVENT_USE_ENROLLMENT = 'EVENT_USE_ENROLLMENT', // events redesign |
  EVENT_ENROLLMENT_INVALID = 'EVENT_ENROLLMENT_INVALID', // events redesign |
  EVENT_PROOF_KEY_INVALID = 'EVENT_PROOF_KEY_INVALID', // events redesign |
  EVENT_PROOF_NOT_FOUND = 'EVENT_PROOF_NOT_FOUND', // events redesign |
  PAYMENT_IDEMPOTENCY_CONFLICT = 'PAYMENT_IDEMPOTENCY_CONFLICT', // events redesign |
  SIMPLE_REGISTRATION_ACCOUNT_EXISTS = 'SIMPLE_REGISTRATION_ACCOUNT_EXISTS', // CONFLICT = An account already matches the email or phone |
  SIMPLE_REGISTRATION_IDENTITY_CONFLICT = 'SIMPLE_REGISTRATION_IDENTITY_CONFLICT', // CONFLICT = Email and phone belong to different accounts |
  CLASS_RECOVERY_EMPTY_SELECTION = 'CLASS_RECOVERY_EMPTY_SELECTION', // VALIDATION_ERROR = No class or unused credit selected |
  CLASS_RECOVERY_NOT_RECOVERABLE = 'CLASS_RECOVERY_NOT_RECOVERABLE', // VALIDATION_ERROR = A selected class cannot be recovered |
  CLASS_RECOVERY_PAYMENT_PENDING = 'CLASS_RECOVERY_PAYMENT_PENDING', // CONFLICT = A class is already in an open recovery payment |
  CLASS_RECOVERY_INVALID_PAYMENT_METHOD = 'CLASS_RECOVERY_INVALID_PAYMENT_METHOD', // VALIDATION_ERROR = Transfer/QR or wallet only |
  CLASS_RECOVERY_NOT_FOUND = 'CLASS_RECOVERY_NOT_FOUND', // RESOURCE_NOT_FOUND = Unknown recovery |
  CLASS_RECOVERY_SETTINGS_INVALID = 'CLASS_RECOVERY_SETTINGS_INVALID', // VALIDATION_ERROR = Settings must be positive integers |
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
  INVOICE_BUYER_ADULT_REQUIRED = 'INVOICE_BUYER_ADULT_REQUIRED',
  INVOICE_DATE_IN_FUTURE = 'INVOICE_DATE_IN_FUTURE',
  ACTING_FOR_FORBIDDEN = 'ACTING_FOR_FORBIDDEN', // AUTHORIZATION_ERROR = The requester is not the active guardian of that person |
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
  DANSSHIP_ERROR_CODE.UNAUTHORIZED,
  DANSSHIP_ERROR_CODE.EMAIL_NOT_VERIFIED,
  DANSSHIP_ERROR_CODE.TEMP_PASSWORD_EXPIRED,
  DANSSHIP_ERROR_CODE.PASSWORD_CHANGE_REQUIRED,
  DANSSHIP_ERROR_CODE.TOO_MANY_REQUESTS,
  DANSSHIP_ERROR_CODE.AUTH_TOKEN_EXPIRED,
  DANSSHIP_ERROR_CODE.AUTH_TOKEN_INVALID,
  DANSSHIP_ERROR_CODE.AUTH_TOKEN_MISSING,
  DANSSHIP_ERROR_CODE.AUTH_OTP_INVALID,
  DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL,
  DANSSHIP_ERROR_CODE.CLASS_FULL,
  DANSSHIP_ERROR_CODE.BOOKING_TIME_OVERLAP,
  DANSSHIP_ERROR_CODE.BOOKING_CLASS_GROUP_NOT_COVERED,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_NOT_ELIGIBLE,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_NOT_STARTED,
  DANSSHIP_ERROR_CODE.BOOKING_SUBSCRIPTION_EXPIRED,
  DANSSHIP_ERROR_CODE.BOOKING_LATE_JOIN_CLOSED,
  DANSSHIP_ERROR_CODE.BOOKING_INSTRUCTOR_OWN_CLASS,
  DANSSHIP_ERROR_CODE.BOOKING_INSTRUCTOR_TEACHING_OVERLAP,
  DANSSHIP_ERROR_CODE.BOOKING_ALREADY_BOOKED,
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
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_LEAD_TIME_REQUIRED,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_INVALID_REQUEST,
  DANSSHIP_ERROR_CODE.STUDIO_RENTAL_SLOT_CONFLICT,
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
  DANSSHIP_ERROR_CODE.SIMPLE_REGISTRATION_ACCOUNT_EXISTS,
  DANSSHIP_ERROR_CODE.SIMPLE_REGISTRATION_IDENTITY_CONFLICT,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_DOCUMENT_NOT_CONFIRMED,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_NO_NEW_CLASSES,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_MONTH_NOT_CLOSED,
  DANSSHIP_ERROR_CODE.INSTRUCTOR_PAYMENT_NO_PENDING_EXTRAS,
  DANSSHIP_ERROR_CODE.SOCIAL_SECURITY_PROOF_NOT_REQUESTED,
]);

export async function logger({ state, response, request, urlParams, buildURL }: LoggerParams) {
  if (state !== RequestState.REJECTED) {
    return;
  }

  // eslint-disable-next-line no-console
  console.error(response);

  const rejected = response as { status?: number; error?: unknown } | null;
  const error = rejected?.error;
  const status = rejected?.status ?? (error instanceof DansshipAPIError ? error.status : undefined);

  if (error instanceof DansshipAPIError && SKIP_API_ERROR_CODES.has(error.body.error_code)) {
    addBreadcrumb({
      category: 'api.expected_error',
      message: error.body.error_code,
      level: 'info',
      data: { status, path: error.body.path },
    });

    return;
  }

  const method = (request.method ?? 'GET').toUpperCase();
  const pathTemplate = toPathTemplate(urlParams.path || buildURL.pathname);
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
