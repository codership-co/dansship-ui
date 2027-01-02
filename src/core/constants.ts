export const languages = [
  { code: 'es', name: 'Español', flag: '🇪🇸' },
  // { code: 'en', name: 'English', flag: '🇺🇸' },
] as const;

export const languageCodes = languages.map(l => l.code);
export type LanguageCode = (typeof languageCodes)[number];
export const defaultLanguage = languages[0];

export const DEFAULT_ROOM_IMAGE =
  'https://content.arquitecturaydiseno.es/medio/2023/12/06/casa-meritxell-ribe-angli-05_5001cc3f_231206133301_1280x794.jpg';

export const DOCUMENT_TYPE_OPTIONS = [
  { value: 'RC', label: 'auth:onboarding.documentTypeOptions.RC' },
  { value: 'CC', label: 'auth:onboarding.documentTypeOptions.CC' },
  { value: 'CE', label: 'auth:onboarding.documentTypeOptions.CE' },
  { value: 'PA', label: 'auth:onboarding.documentTypeOptions.PA' },
  { value: 'TI', label: 'auth:onboarding.documentTypeOptions.TI' },
];

export const FIGURE_DIFFICULTY_OPTIONS = [
  { value: 'basic', label: 'difficulty:basic' },
  { value: 'intermediate', label: 'difficulty:intermediate' },
  { value: 'intermediate-advance', label: 'difficulty:intermediate-advance' },
  { value: 'advance', label: 'difficulty:advance' },
] as const;

export const FIGURE_TYPE_OPTIONS = [
  { value: 'spins', label: 'figureTypes:spins' },
  { value: 'climbs', label: 'figureTypes:climbs' },
  { value: 'inverts', label: 'figureTypes:inverts' },
  { value: 'flexibility', label: 'figureTypes:flexibility' },
  { value: 'strength', label: 'figureTypes:strength' },
] as const;

export const COUNTRY_CODE_OPTIONS = [
  { value: '+57', label: '🇨🇴 +57' },
  { value: '+58', label: '🇻🇪 +58' },
  { value: '+1', label: '🇺🇸 +1' },
  { value: '+34', label: '🇪🇸 +34' },
  { value: '+52', label: '🇲🇽 +52' },
];

export const RELATIVE_OPTIONS = [
  { value: 'mother', label: 'auth:onboarding.relativeOptions.mother' },
  { value: 'father', label: 'auth:onboarding.relativeOptions.father' },
  { value: 'sibling', label: 'auth:onboarding.relativeOptions.sibling' },
  { value: 'couple', label: 'auth:onboarding.relativeOptions.couple' },
  { value: 'familiar', label: 'auth:onboarding.relativeOptions.familiar' },
  { value: 'friend', label: 'auth:onboarding.relativeOptions.friend' },
  { value: 'other', label: 'auth:onboarding.relativeOptions.other' },
];
export const DISCOVERY_OPTIONS = [
  { value: 'instagram', label: 'auth:onboarding.discoveryOptions.instagram' },
  { value: 'tiktok', label: 'auth:onboarding.discoveryOptions.tiktok' },
  { value: 'google', label: 'auth:onboarding.discoveryOptions.google' },
  { value: 'recomendation', label: 'auth:onboarding.discoveryOptions.recomendation' },
  { value: 'other', label: 'auth:onboarding.discoveryOptions.other' },
];
export const GOALS_OPTIONS = [
  { value: 'personalChallenge', label: 'auth:onboarding.goalsOptions.personalChallenge' },
  { value: 'reduceStress', label: 'auth:onboarding.goalsOptions.reduceStress' },
  { value: 'buildBody', label: 'auth:onboarding.goalsOptions.buildBody' },
  { value: 'joinCommunity', label: 'auth:onboarding.goalsOptions.joinCommunity' },
  { value: 'other', label: 'auth:onboarding.goalsOptions.other' },
];
export const DISCIPLINES_OPTIONS = [
  { value: 'poleDance', label: 'auth:onboarding.disciplineOptions.poleDance' },
  { value: 'flexibility', label: 'auth:onboarding.disciplineOptions.flexibility' },
  { value: 'fabric', label: 'auth:onboarding.disciplineOptions.fabric' },
  { value: 'ring', label: 'auth:onboarding.disciplineOptions.ring' },
  { value: 'dance', label: 'auth:onboarding.disciplineOptions.dance' },
];
export const LEVEL_OPTIONS = [
  { value: 'never', label: 'auth:onboarding.levelOptions.never' },
  { value: 'beginner', label: 'auth:onboarding.levelOptions.beginner' },
  { value: 'intermediate', label: 'auth:onboarding.levelOptions.intermediate' },
  { value: 'advanced', label: 'auth:onboarding.levelOptions.advanced' },
];
export const SCHEDULE_OPTIONS = [
  { value: 'monFriFrom6to10', label: 'auth:onboarding.scheduleOptions.monFriFrom6to10' },
  { value: 'monFriFrom10to16', label: 'auth:onboarding.scheduleOptions.monFriFrom10to16' },
  { value: 'monFriFrom16to21', label: 'auth:onboarding.scheduleOptions.monFriFrom16to21' },
  { value: 'saturday', label: 'auth:onboarding.scheduleOptions.saturday' },
  { value: 'sunday', label: 'auth:onboarding.scheduleOptions.sunday' },
  { value: 'holidays', label: 'auth:onboarding.scheduleOptions.holidays' },
];

export const DAY_OF_WEEK_OPTIONS = [
  { value: 'monday', label: 'common:days.monday' },
  { value: 'tuesday', label: 'common:days.tuesday' },
  { value: 'wednesday', label: 'common:days.wednesday' },
  { value: 'thursday', label: 'common:days.thursday' },
  { value: 'friday', label: 'common:days.friday' },
  { value: 'saturday', label: 'common:days.saturday' },
  { value: 'sunday', label: 'common:days.sunday' },
] as const;

export const AUTH_SESSION_KEY = 'auth_session';
export const AUTH_TOKEN_KEY = 'auth_token';

/**
 * Legal documents served from `public/assets/legal`. Replace a file to update
 * the document; nothing else hard-codes these paths.
 */
export const LEGAL_DOCUMENTS = {
  /** Terms of service; the API records its acceptance with this path. */
  termsOfService: '/assets/legal/terminos-y-condiciones.pdf',
  /** Data policy; the API records its acceptance with this path. */
  privacyPolicy: '/assets/legal/politica-privacidad.pdf',
  /** Placeholder until legal ships the final document (ADR-056). */
  classRecoveryTerms: '/assets/legal/terminos-recuperacion-clases.pdf',
  /** Plan freeze terms (ADR-004, addendum 2026-12-18). */
  subscriptionFreezeTerms: '/assets/legal/terminos-congelamiento-planes.pdf',
  /** Account deletion terms (ADR-096); the API records the version accepted. */
  accountDeletionTerms: '/assets/legal/terminos-eliminacion-cuenta.pdf',
} as const;

/** `/legal?tab=<value>` opens that document's tab directly. */
export const LEGAL_TAB_QUERY_PARAM = 'tab';
export const LEGAL_TAB_QUERY = {
  classRecoveryTerms: 'class-recovery-terms',
  subscriptionFreezeTerms: 'subscription-freeze-terms',
  accountDeletionTerms: 'account-deletion-terms',
} as const;

/** Query param of `/admin/payments` that opens one payment's review (API manager alert link). */
export const ADMIN_PAYMENT_QUERY_PARAM = 'payment';

export const PageURLS = {
  home: '/',
  plans: '/plans',
  legal: '/legal',
  legalClassRecoveryTerms: `/legal?${LEGAL_TAB_QUERY_PARAM}=${LEGAL_TAB_QUERY.classRecoveryTerms}`,
  legalSubscriptionFreezeTerms: `/legal?${LEGAL_TAB_QUERY_PARAM}=${LEGAL_TAB_QUERY.subscriptionFreezeTerms}`,
  legalAccountDeletionTerms: `/legal?${LEGAL_TAB_QUERY_PARAM}=${LEGAL_TAB_QUERY.accountDeletionTerms}`,
  location: '/location',
  halloween: '/halloween',
  tuEntrada: (token: string) => `/tu-entrada/${token}`,
  auth: {
    login: '/auth/login',
    signup: '/auth/signup',
    forgotPassword: '/auth/forgot-password',
    verifyEmail: '/auth/verify-email',
    resetPassword: '/auth/reset-password',
    onboarding: '/auth/onboarding',
    changePassword: '/auth/change-password',
    verifyInstructor: '/auth/verify-instructor',
    createPassword: '/auth/create-password',
    checkEmail: '/auth/check-email',
  },
  profile: {
    root: '/profile',
    user: (id: string | number) => `/profile/${id}`,
    subscription: '/profile/subscription',
    bookings: '/profile/bookings',
    signup: (id: string) => `/profile/bookings/inscripciones/${id}`,
    signupEdit: (id: string) => `/profile/bookings/inscripciones/${id}/editar`,
    entry: (personId: string) => `/profile/bookings/entradas/${personId}`,
    recoverClasses: '/profile/bookings/recover',
    /** Opens «Notificaciones», like the link in the emails that can be turned off. */
    emails: '/profile?section=emails',
    family: '/profile/family',
    wallet: '/profile/wallet',
    paymentDocuments: '/profile/payment-documents',
    gifts: '/profile/gifts',
    rewards: '/profile/rewards',
  },
  instructor: {
    root: '/instructor',
    studentProfile: (classId: string, userId: string) => `/instructor/classes/${classId}/roster/${userId}`,
  },
  admin: {
    root: '/admin',
    agenda: '/admin/agenda',
    users: '/admin/users',
    userCreate: '/admin/users/new',
    userEdit: (userId: string | number) => `/admin/users/${userId}/edit`,
    userDetails: (userId: string | number) => `/admin/users/${userId}`,
    classRoster: (classId: string | number) => `/admin/classes/${classId}/roster`,
    agendaConflicts: '/admin/agenda/conflicts',
    inventory: '/admin/inventory',
    paymentAssignments: '/admin/payment-assignments',
    payroll: '/admin/payroll',
    payrollAssignments: '/admin/payroll?tab=assignments',
    scheduleBuilder: '/admin/schedule-builder',
    reports: '/admin/reports',
    reportsTab: (tab: string) => `/admin/reports?tab=${encodeURIComponent(tab)}`,
    bookings: '/admin/bookings',
    assisted: '/admin/assisted',
    assistedFor: (userId: string | number, tab?: string) => `/admin/assisted?user=${userId}${tab ? `&tab=${tab}` : ''}`,
    /** "+ Inscribir persona": Atención asistida → Evento with the event preselected. */
    assistedEvent: (eventId: string) => `/admin/assisted?tab=event&event=${encodeURIComponent(eventId)}`,
    payments: '/admin/payments',
    /** One payment's review, opened from the "Pago por revisar" manager email. */
    paymentReview: (paymentId: string) =>
      `/admin/payments?${ADMIN_PAYMENT_QUERY_PARAM}=${encodeURIComponent(paymentId)}`,
    merch: '/admin/merch',
    merchPos: '/admin/merch/pos',
    rewards: '/admin/rewards',
    app: '/admin/app',
    userRewards: (userId: string) => `/admin/users/${userId}?tab=rewards`,
    figures: '/admin/figures',
    studioRental: '/admin/studio-rental',
    doorCode: '/admin/door-code',
    campaigns: '/admin/campaigns',
    eventos: '/admin/eventos',
    eventoNew: '/admin/eventos/new',
    eventoEdit: (id: string) => `/admin/eventos/${id}`,
    /** «Ver en tablet»: the running order on the coordinator's tablet (ADR-064 addenda 2026-12-06). */
    eventoSchedule: (id: string) => `/admin/eventos/${id}/cronograma`,
    eventoSignup: (eventId: string, signupId: string) => `/admin/eventos/${eventId}/inscripciones/${signupId}`,
    entryDoor: '/admin/entradas',
    entryDoorEvent: (eventId: string) => `/admin/entradas/${eventId}`,
    eventoComboNew: '/admin/eventos/combos/new',
    eventoComboEdit: (id: string) => `/admin/eventos/combos/${id}`,
    talleres: '/admin/eventos',
    tallerNew: '/admin/eventos/new',
    tallerEdit: (id: string) => `/admin/eventos/${id}`,
    tallerComboNew: '/admin/eventos/combos/new',
    tallerComboEdit: (id: string) => `/admin/eventos/combos/${id}`,
  },
  figures: '/figures',
  figuresById: (id: string | number) => `/figures/${id}`,
  browse: '/browse',
  classes: '/classes',
  profileEdit: '/profile/edit',
  figureCompleted: '/figure/completed',
  figureSaved: '/figure/saved',
  paymentsResult: '/payments/result',
  gifts: {
    claim: '/gifts/claim',
  },
  studioRentalBrowse: '/studio-rental/browse',
  studioRentalRequests: '/studio-rental/requests',
  studioRentalResult: '/studio-rental/result',
  studioRentalDetail: (id: string) => `/studio-rental/result?rentalId=${encodeURIComponent(id)}`,
  eventos: '/eventos',
  eventoLanding: (slug: string) => `/eventos/${slug}`,
  /** A guest purchase's result (no session; ADR-062, addendum 2026-12-09). */
  guestPaymentResult: '/eventos/pago-invitado',
  eventoRepay: (slug: string, purchaseId: string) => `/eventos/${slug}?repagar=${encodeURIComponent(purchaseId)}`,
  eventoAccess: (token: string) => `/eventos/acceso/${token}`,
  /** The admin's "Previsualizar": the landing (a draft too) as the person sees it, nothing is saved or paid. */
  eventoPreview: (slug: string) => `/eventos/${slug}?preview=1`,
  eventoSignupForm: (slug: string, typeId: string, preview = false) =>
    `/eventos/${slug}/inscripcion/${typeId}${preview ? '?preview=1' : ''}`,
  managedEvents: '/eventos/managed',
  managedEvent: (id: string) => `/eventos/managed/${id}`,
  talleres: '/eventos',
  tallerLanding: (slug: string) => `/eventos/${slug}`,
  managedWorkshops: '/eventos/managed',
  managedWorkshop: (id: string) => `/eventos/managed/${id}`,
} as const;
