export enum ROLE {
  ADMIN = 'admin',
  AREA_LEADER = 'area_leader',
  INSTRUCTOR = 'instructor',
  USER = 'user',
  COACH = 'coach',
}

export enum PERMISSION {
  // USERS
  USER_READ = 'read:user',
  FAMILY_READ = 'read:family',
  GUARDIANSHIP_MANAGE = 'manage:guardianship',
  USER_MANAGE = 'manage:user',
  USER_CONTEXT_MANAGE = 'manage:user_context',
  USER_REGISTER = 'register:user',
  PLAN_PURCHASE_REGISTER = 'register:plan_purchase',
  EVENT_INSTALLMENT_PAYMENT_REGISTER = 'register:event_installment_payment',
  USER_CONTACT_CORRECT = 'correct:user_contact',
  ACCOUNT_LINKS_MANAGE = 'manage:account_links',
  USER_ACCOUNTS_MERGE = 'merge:user_accounts',
  CLASS_GIFT = 'gift:class',
  /** Use a class of one person's plan for another to attend (ADR-078). */
  CLASS_LEND = 'lend:class',
  SIMPLE_ACCOUNT_REGISTER = 'register:simple_account',
  CONTACT_LEAD_READ = 'read:contact_lead',
  CONTACT_LEAD_MANAGE = 'manage:contact_lead',

  // ATTENDANCE
  ATTENDANCE_MARK = 'mark:attendance',

  // AVAILABILITY
  AVAILABILITY_READ = 'read:availability',
  AVAILABILITY_SUBMIT = 'submit:availability',

  // BOOKING
  BOOKING_CANCEL = 'cancel:booking',
  BOOKING_CREATE = 'create:booking',
  BOOKING_MANAGE = 'manage:booking',
  CLASS_CREDIT_REFUND = 'refund:class_credit',
  BOOKING_READ = 'read:booking',

  // CLASS CATALOG
  CLASS_CATALOG_MANAGE = 'manage:class_catalog',
  CLASS_CATALOG_READ = 'read:class_catalog',

  // CLASS GROUP
  CLASS_GROUP_MANAGE = 'manage:class_group',

  // DISCOUNT
  DISCOUNT_MANAGE = 'manage:discount',

  // FIGURE
  FIGURE_MANAGE = 'manage:figure',

  // INSTRUCTOR
  INSTRUCTOR_LIST = 'list:instructor',
  INSTRUCTOR_INVITE = 'invite:instructor',
  /** Instructor daily WhatsApp confirmation exceptions (Vista 360). */
  INSTRUCTOR_MANAGE = 'manage:instructor',

  // INSTRUCTOR PAYMENT DOCUMENTS
  OWN_PAYMENT_DOCUMENT_MANAGE = 'manage:own_payment_document',
  INSTRUCTOR_PAYMENT_DOCUMENT_READ = 'read:instructor_payment_document',
  INSTRUCTOR_PAYMENT_DOCUMENT_VOID = 'void:instructor_payment_document',
  INSTRUCTOR_PAYMENT_DOCUMENT_PROCESS = 'process:instructor_payment_document',
  INSTRUCTOR_PAY_RATE_MANAGE = 'manage:instructor_pay_rate',
  PAYROLL_READ = 'read:payroll',
  PAYROLL_ADJUSTMENTS_MANAGE = 'manage:payroll_adjustments',

  // ELECTRONIC INVOICES
  ELECTRONIC_INVOICE_MANAGE = 'manage:electronic_invoice',

  // FINANCE (income total and other income)
  FINANCE_MANAGE = 'manage:finance',

  // ORDER
  ORDER_CREATE = 'create:order',

  // PAYMENT
  PAYMENT_MANAGE = 'manage:payment',

  // WALLET
  WALLET_MANAGE = 'manage:wallet',

  // DOOR CODE
  DOOR_CODE_MANAGE = 'manage:door_code',

  // PLAN
  PLAN_MANAGE = 'manage:plan',

  // PRODUCT
  PRODUCT_MANAGE = 'manage:product',

  // PROGRESS
  PROGRESS_MANAGE = 'manage:progress',

  // REPORT
  REPORT_READ = 'read:report',

  // FINANCIAL REPORT
  FINANCIAL_REPORT_READ = 'read:financial_report',

  // STUDENT REPORT
  STUDENT_REPORT_READ = 'read:student_report',

  // INSTRUCTOR REPORT
  INSTRUCTOR_REPORT_READ = 'read:instructor_report',

  // STUDIO RENTAL REPORT
  STUDIO_RENTAL_REPORT_READ = 'read:studio_rental_report',

  // EVENT REPORT
  EVENT_REPORT_READ = 'read:event_report',

  // ROLE
  ROLE_MANAGE = 'manage:role',

  // ROOM
  ROOM_MANAGE = 'manage:room',
  ROOM_READ = 'read:room',

  // ROSTER
  ROSTER_ADD = 'add:roster',
  ROSTER_READ = 'read:roster',

  // STUDENT PROFILE
  STUDENT_PROFILE_READ = 'read:student_profile',

  // SCHEDULE
  SCHEDULE_MANAGE = 'manage:schedule',
  SCHEDULE_DRAFT_CREATE = 'create:schedule_draft',
  SCHEDULED_CLASS_UPDATE = 'update:scheduled_class',
  SCHEDULED_CLASS_CANCEL = 'cancel:scheduled_class',

  // STUDIO RENTAL
  STUDIO_RENTAL_CREATE = 'create:studio_rental',
  STUDIO_RENTAL_MANAGE = 'manage:studio_rental',
  STUDIO_RENTAL_READ = 'read:studio_rental',

  // SUBSCRIPTION
  SUBSCRIPTION_MANAGE = 'manage:subscription',
  SUBSCRIPTION_PURCHASE = 'purchase:subscription',
  SUBSCRIPTION_READ = 'read:subscription',

  // BENEFIT
  BENEFIT_READ = 'read:benefit',
  BENEFIT_MANAGE = 'manage:benefit',
  BENEFIT_GRANT = 'grant:benefit',
  HALLOWEEN_WHEEL_MANAGE = 'manage:halloween_wheel',

  // REWARDS
  /** Points and redemptions (ADR-086). Admin only. */
  REWARDS_MANAGE = 'manage:rewards',

  // MOBILE APP
  /** Versions of the mobile app and mandatory updates (ADR-097). Admin only. */
  MOBILE_APP_MANAGE = 'manage:mobile_app',

  // ACCOUNT DELETION
  /** Accounts deleted by their owners and what is left to finish (ADR-096). Admin only. */
  ACCOUNT_DELETION_RESOLVE = 'resolve:account_deletion',

  // CAMPAIGN
  CAMPAIGN_MANAGE = 'manage:campaign',

  // EVENT
  EVENT_MANAGE = 'manage:event',
  EVENT_PURCHASE = 'purchase:event',
  EVENT_ENTRY_VALIDATE = 'validate:event_entry',
  /** "+ Inscribir persona" on events configured by participant types (admin only). */
  EVENT_ENROLL = 'enroll:event',
  /** Cancel an event and return its payments to a wallet (admin only). */
  EVENT_CANCEL = 'cancel:event',

  // CLASS FEEDBACK
  CLASS_FEEDBACK_READ = 'read:class_feedback',

  // NOTIFICATION
  NOTIFICATION_MANAGE = 'manage:notification',
}

export const InstructorPermissions = {
  dashboard: [
    PERMISSION.ROSTER_READ,
    PERMISSION.AVAILABILITY_SUBMIT,
    PERMISSION.AVAILABILITY_READ,
    PERMISSION.ATTENDANCE_MARK,
    PERMISSION.ROSTER_ADD,
  ],
  studentProfile: [PERMISSION.STUDENT_PROFILE_READ],
};

export const StudentPermissions = {
  training: [PERMISSION.PROGRESS_MANAGE],
  bookings: [PERMISSION.BOOKING_READ, PERMISSION.BOOKING_CREATE, PERMISSION.BOOKING_CANCEL],
  subscription: [PERMISSION.SUBSCRIPTION_READ, PERMISSION.SUBSCRIPTION_PURCHASE],
  studioRental: [PERMISSION.STUDIO_RENTAL_READ, PERMISSION.STUDIO_RENTAL_CREATE],
  eventos: [PERMISSION.EVENT_PURCHASE],
};

/** One permission per tab of Atención asistida (and per Cuenta sub-tab). */
export const AssistedPermissions = {
  accountCreate: [PERMISSION.USER_REGISTER],
  accountData: [PERMISSION.USER_CONTACT_CORRECT],
  accountLinks: [PERMISSION.ACCOUNT_LINKS_MANAGE],
  accountMerge: [PERMISSION.USER_ACCOUNTS_MERGE],
  plan: [PERMISSION.PLAN_PURCHASE_REGISTER],
  class: [PERMISSION.BOOKING_MANAGE],
  /** Legacy manual payment or the enrollment of configured events. */
  event: [PERMISSION.EVENT_INSTALLMENT_PAYMENT_REGISTER, PERMISSION.EVENT_ENROLL],
  eventEnroll: [PERMISSION.EVENT_ENROLL],
  contacts: [PERMISSION.CONTACT_LEAD_READ],
  benefits: [PERMISSION.BENEFIT_GRANT],
};

export const AdminPermissions = {
  users: [PERMISSION.USER_MANAGE],
  userRegistration: [PERMISSION.USER_REGISTER],
  planPurchaseRegistration: [PERMISSION.PLAN_PURCHASE_REGISTER],
  eventInstallmentPayment: [PERMISSION.EVENT_INSTALLMENT_PAYMENT_REGISTER],
  userContext: [PERMISSION.USER_CONTEXT_MANAGE],
  roles: [PERMISSION.ROLE_MANAGE],
  scheduleBuilder: [PERMISSION.SCHEDULE_MANAGE, PERMISSION.SCHEDULE_DRAFT_CREATE],
  scheduleManage: [PERMISSION.SCHEDULE_MANAGE],
  inventory: [
    PERMISSION.ROOM_MANAGE,
    PERMISSION.CLASS_CATALOG_MANAGE,
    PERMISSION.CLASS_GROUP_MANAGE,
    PERMISSION.PLAN_MANAGE,
  ],
  bookings: [PERMISSION.BOOKING_MANAGE],
  classCreditRefund: [PERMISSION.CLASS_CREDIT_REFUND],
  payments: [PERMISSION.PAYMENT_MANAGE],
  wallet: [PERMISSION.WALLET_MANAGE],
  doorCode: [PERMISSION.DOOR_CODE_MANAGE],
  subscriptions: [PERMISSION.SUBSCRIPTION_MANAGE],
  benefits: [PERMISSION.BENEFIT_READ],
  benefitWindows: [PERMISSION.BENEFIT_MANAGE],
  halloweenWheel: [PERMISSION.HALLOWEEN_WHEEL_MANAGE],
  rewards: [PERMISSION.REWARDS_MANAGE],
  mobileApp: [PERMISSION.MOBILE_APP_MANAGE],
  accountDeletions: [PERMISSION.ACCOUNT_DELETION_RESOLVE],
  merch: [PERMISSION.PRODUCT_MANAGE],
  merchPos: [PERMISSION.ORDER_CREATE],
  figures: [PERMISSION.FIGURE_MANAGE],
  reports: [PERMISSION.REPORT_READ],
  studentReports: [PERMISSION.STUDENT_REPORT_READ],
  instructorReports: [PERMISSION.INSTRUCTOR_REPORT_READ],
  studioRentalReports: [PERMISSION.STUDIO_RENTAL_REPORT_READ],
  eventReports: [PERMISSION.EVENT_REPORT_READ],
  financialReports: [PERMISSION.FINANCIAL_REPORT_READ],
  notifications: [PERMISSION.NOTIFICATION_MANAGE],
  /** General rule of the instructor daily WhatsApp confirmation (Reportes › Notificaciones). */
  instructorConfirmationSettings: [PERMISSION.NOTIFICATION_MANAGE],
  /** Per-instructor exceptions in the Vista 360. */
  instructorConfirmationRules: [PERMISSION.INSTRUCTOR_MANAGE],
  studioRental: [PERMISSION.STUDIO_RENTAL_MANAGE],
  campaigns: [PERMISSION.CAMPAIGN_MANAGE],
  eventos: [PERMISSION.EVENT_MANAGE],
  classFeedback: [PERMISSION.CLASS_FEEDBACK_READ],
};

/** Page + menu access for Inventario y Facturación (tabs are gated individually). */
export const AdminInventoryPagePermissions = [
  ...AdminPermissions.inventory,
  ...AdminPermissions.doorCode,
  ...AdminPermissions.benefitWindows,
];

/** Page + menu access for Atención asistida: any tab permission opens it. */
export const AssistedPagePermissions = [
  ...AssistedPermissions.accountCreate,
  ...AssistedPermissions.accountData,
  ...AssistedPermissions.accountLinks,
  ...AssistedPermissions.accountMerge,
  ...AssistedPermissions.plan,
  ...AssistedPermissions.class,
  ...AssistedPermissions.event,
  ...AssistedPermissions.contacts,
  ...AssistedPermissions.benefits,
];
