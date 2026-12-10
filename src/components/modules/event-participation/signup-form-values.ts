import { emptyTicket, inboxEmail, ticketPayload, type TicketDraft } from './tickets';

import {
  answerErrorPath,
  emptyAnswer,
  isAnswerEmpty,
  isAnswerItem,
  isFileAnswer,
} from '@components/modules/dynamic-form/form-items';
import {
  isFieldVisible,
  type MySignup,
  type ParticipantField,
  type RegistrationOption,
  type RegistrationOptionKind,
  type SignupActPayload,
  type SignupActStatus,
  type SignupAnswerValue,
  type SignupApplication,
  type SignupMemberPayload,
  type SignupSubmitPayload,
} from '@core/api';

export interface MemberDraft {
  full_name: string;
  is_minor: boolean;
  email: string;
  phone: string;
  family_minor_user_id: string;
}

/** One act («número») in the form: `id` is empty for a new one. */
export interface ActDraft {
  id: string;
  status: SignupActStatus | 'new';
  number: number | null;
  title: string | null;
  answers: Record<string, SignupAnswerValue>;
  /** False for an act the person can no longer change (e.g. «No aprobado»). */
  editable: boolean;
  removable: boolean;
}

export interface SignupFormValues {
  /** "¿Cómo te inscribes?": the chosen option; the people inputs come from it. */
  registration_option: RegistrationOptionKind | '';
  answers: Record<string, SignupAnswerValue>;
  /** Types with «Permite varios números»: the acts, each with its own answers. */
  acts: Array<ActDraft>;
  members: Array<MemberDraft>;
  tickets: Array<TicketDraft>;
  /**
   * The adult entry whose email receives every entry («Quiero que a este correo lleguen todas las
   * entradas»), or null. The other entries may then go without an email.
   */
  inbox_index: number | null;
  partner_email: string;
  package_id: string;
  people_count: string;
  donation_type_ids: Array<string>;
  accepted_terms: boolean;
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** Fields answered inside each act; empty when the form takes no acts. */
export function actFieldsOf(fields: Array<ParticipantField>, allowsActs: boolean): Array<ParticipantField> {
  return allowsActs ? fields.filter(field => field.per_act) : [];
}

/** Fields answered once per signup (every field when the form takes no acts). */
export function signupFieldsOf(fields: Array<ParticipantField>, allowsActs: boolean): Array<ParticipantField> {
  return allowsActs ? fields.filter(field => !field.per_act) : fields;
}

/** Saved answers → form answers: a saved file stays as is; a saved link fills both inputs. */
export function initialAnswers(
  fields: Array<ParticipantField>,
  raw?: Record<string, SignupAnswerValue> | null,
): Record<string, SignupAnswerValue> {
  const answers: Record<string, SignupAnswerValue> = {};

  fields.forEach(field => {
    if (!isAnswerItem(field)) return;

    const saved = raw?.[field.key];

    // A saved file stays as is; a saved link fills both inputs.
    answers[field.key] =
      (field.kind === 'link' || field.kind === 'file') &&
      saved &&
      typeof saved === 'object' &&
      !Array.isArray(saved) &&
      !isFileAnswer(saved)
        ? { url: saved.url ?? '', note: saved.note ?? '' }
        : (saved ?? (emptyAnswer(field) as SignupAnswerValue));
  });

  return answers;
}

/** A new act with empty answers. */
export function newActDraft(actFields: Array<ParticipantField>): ActDraft {
  return {
    id: '',
    status: 'new',
    number: null,
    title: null,
    answers: initialAnswers(actFields),
    editable: true,
    removable: true,
  };
}

/** Quoted names of donations the studio no longer takes. The joining word is a locale string. */
export function quotedDonationNames(names: Array<string> | undefined, t: Translate): string {
  const quoted = (names ?? []).filter(Boolean).map(name => `«${name}»`);

  if (quoted.length <= 1) return quoted[0] ?? '';

  const join = t('eventos:participation.form.donationNamesJoin');

  return `${quoted.slice(0, -1).join(', ')} ${join} ${quoted[quoted.length - 1]}`;
}

export function initialSignupValues(
  fields: Array<ParticipantField>,
  signup?: MySignup | null,
  options: Array<RegistrationOption> = [],
  allowsActs = false,
  activeDonationIds?: Array<string>,
): SignupFormValues {
  const actFields = actFieldsOf(fields, allowsActs);
  const answers = initialAnswers(signupFieldsOf(fields, allowsActs), signup?.raw_answers);
  const savedActs = signup?.acts ?? [];
  const acts: Array<ActDraft> = !allowsActs
    ? []
    : savedActs.length > 0
      ? savedActs.map(act => ({
          id: act.id,
          status: act.status,
          number: act.number,
          title: act.title,
          answers: initialAnswers(actFields, act.raw_answers),
          editable: act.editable && act.status !== 'not_approved',
          removable: act.removable,
        }))
      : [newActDraft(actFields)];

  return {
    registration_option: signup?.registration_option ?? (options.length === 1 ? options[0].kind : ''),
    answers,
    acts,
    tickets: [emptyTicket()],
    inbox_index: null,
    partner_email: '',
    package_id: '',
    people_count: '',
    members: (signup?.members ?? []).map(member => ({
      full_name: member.full_name,
      is_minor: member.is_minor,
      email: member.email ?? '',
      phone: member.phone ?? '',
      family_minor_user_id: member.family_minor_user_id ?? '',
    })),
    donation_type_ids: (signup?.donation_type_ids ?? []).filter(
      id => !activeDonationIds || activeDonationIds.includes(id),
    ),
    accepted_terms: false,
  };
}

const isEmpty = (field: ParticipantField, value: SignupAnswerValue) => isAnswerEmpty(field, value);

/** The act's fields shown now: a per-act field may depend on a signup answer or on another answer of the act. */
export function visibleActFields(
  actFields: Array<ParticipantField>,
  signupAnswers: Record<string, SignupAnswerValue>,
  actAnswers: Record<string, SignupAnswerValue>,
): Array<ParticipantField> {
  return actFields.filter(field => isFieldVisible(field, { ...signupAnswers, ...actAnswers }));
}

function checkAnswers(
  fields: Array<ParticipantField>,
  answers: Record<string, SignupAnswerValue>,
  prefix: string,
  t: Translate,
  errors: Record<string, string>,
) {
  fields.forEach(field => {
    if (!isAnswerItem(field)) return;

    const value = answers[field.key];
    const path = answerErrorPath(prefix, field);

    if (field.required && isEmpty(field, value)) {
      errors[path] = t('validation:required');

      return;
    }

    if (field.kind === 'long_text' && typeof value === 'string') {
      const max = field.options.max_length ?? 1000;

      if (value.length > max) errors[path] = t('eventos:participation.form.tooLong', { max });
    }
  });
}

/** Client-side checks that mirror the server (which stays the source of truth). Keys are form paths. */
export function validateSignup(
  values: SignupFormValues,
  visibleFields: Array<ParticipantField>,
  t: Translate,
  option?: RegistrationOption | null,
  actFields: Array<ParticipantField> = [],
  requiresDonation = false,
): Record<string, string> {
  const errors: Record<string, string> = {};

  checkAnswers(visibleFields, values.answers, 'answers', t, errors);
  values.acts.forEach((act, index) => {
    if (!act.editable) return;

    checkAnswers(
      visibleActFields(actFields, values.answers, act.answers),
      act.answers,
      `acts.${index}.answers`,
      t,
      errors,
    );
  });

  if (values.registration_option === 'group' && option?.members_required !== false && values.members.length === 0) {
    errors.members = t('eventos:participation.form.membersRequired');
  }

  if (values.registration_option === 'pair' && !values.partner_email.includes('@')) {
    errors.partner_email = t('eventos:participation.form.emailInvalid');
  }

  if (values.registration_option === 'group_booking' && !(Number(values.people_count) > 0)) {
    errors.people_count = t('validation:required');
  }

  if (requiresDonation && values.donation_type_ids.length === 0) {
    errors.donation_type_ids = t('eventos:participation.form.donationRequired');
  }

  (values.registration_option === 'group' ? values.members : []).forEach((member, index) => {
    if (!member.full_name.trim()) {
      errors[`members.${index}.full_name`] = t('validation:required');
    }

    if (!member.is_minor) {
      if (!member.email.includes('@')) errors[`members.${index}.email`] = t('eventos:participation.form.emailInvalid');

      if (!member.phone.trim()) errors[`members.${index}.phone`] = t('validation:required');
    }
  });

  return errors;
}

/** Only the answers of the given (visible) fields, trimmed; empty optional answers are left out. */
function cleanAnswers(
  fields: Array<ParticipantField>,
  source: Record<string, SignupAnswerValue>,
): Record<string, SignupAnswerValue> {
  const answers: Record<string, SignupAnswerValue> = {};

  fields.forEach(field => {
    if (!isAnswerItem(field)) return;

    const value = source[field.key];

    if (isEmpty(field, value) && field.kind !== 'checkbox') return;

    if (typeof value === 'string') {
      answers[field.key] = value.trim();
    } else if (isFileAnswer(value)) {
      answers[field.key] = { ...value, note: value.note?.trim() || null };
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      answers[field.key] = { url: value.url.trim(), note: value.note?.trim() || null };
    } else {
      answers[field.key] = value;
    }
  });

  return answers;
}

/** The acts to send: kept ones by `id`; an act she can't change goes by `id` alone (its answers stay). */
function actsPayload(values: SignupFormValues, actFields: Array<ParticipantField>): Array<SignupActPayload> {
  return values.acts.map(act => {
    if (!act.editable) return { id: act.id, answers: {} };

    const answers = cleanAnswers(visibleActFields(actFields, values.answers, act.answers), act.answers);

    return act.id ? { id: act.id, answers } : { answers };
  });
}

/** Only the answers of visible fields, trimmed; empty optional answers are left out. */
export function toSignupPayload(
  values: SignupFormValues,
  visibleFields: Array<ParticipantField>,
  extra: { termsVersionId: string | null; actFields?: Array<ParticipantField>; allowsActs?: boolean },
): SignupSubmitPayload {
  const answers = cleanAnswers(visibleFields, values.answers);
  // Members come from the chosen option ("En grupo"), not from a form field.
  const showsMembers = values.registration_option === 'group';

  const members: Array<SignupMemberPayload> = showsMembers
    ? values.members.map(member =>
        member.is_minor
          ? {
              full_name: member.full_name.trim(),
              is_minor: true,
              family_minor_user_id: member.family_minor_user_id || null,
            }
          : {
              full_name: member.full_name.trim(),
              is_minor: false,
              email: member.email.trim(),
              phone: member.phone.trim(),
            },
      )
    : [];

  return {
    answers,
    ...(extra.allowsActs ? { acts: actsPayload(values, extra.actFields ?? []) } : {}),
    members,
    donation_type_ids: values.donation_type_ids,
    accepted_terms: values.accepted_terms,
    terms_version_id: extra.termsVersionId,
    ...(values.registration_option ? { registration_option: values.registration_option } : {}),
  };
}

/** The one signup body (`POST /events/by-slug/{slug}/signups[/quote]`): people come from the chosen option. */
export function toSignupApplication(
  values: SignupFormValues,
  visibleFields: Array<ParticipantField>,
  extra: {
    participantTypeId: string;
    termsVersionId: string | null;
    actFields?: Array<ParticipantField>;
    allowsActs?: boolean;
  },
): SignupApplication {
  const base = toSignupPayload(values, visibleFields, {
    termsVersionId: extra.termsVersionId,
    actFields: extra.actFields,
    allowsActs: extra.allowsActs,
  });
  const option = values.registration_option;

  return {
    participant_type_id: extra.participantTypeId,
    registration_option: option || null,
    answers: base.answers,
    ...(base.acts ? { acts: base.acts } : {}),
    members: base.members,
    tickets: option === 'multi_ticket' ? ticketPayload(values.tickets) : [],
    pass_delivery_email: option === 'multi_ticket' ? inboxEmail(values.tickets, values.inbox_index) : null,
    partner_email: option === 'pair' ? values.partner_email.trim() : null,
    package_id: values.package_id || null,
    people_count: option === 'group_booking' && values.people_count ? Number(values.people_count) : null,
    donation_type_ids: base.donation_type_ids,
    accepted_terms: base.accepted_terms,
    terms_version_id: base.terms_version_id,
  };
}
