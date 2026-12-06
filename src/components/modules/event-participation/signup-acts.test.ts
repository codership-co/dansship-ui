import { describe, expect, it } from 'vitest';

import { artistForm, mySignup } from './participation.fixtures';
import {
  actFieldsOf,
  initialSignupValues,
  newActDraft,
  signupFieldsOf,
  toSignupApplication,
  toSignupPayload,
  validateSignup,
} from './signup-form-values';

import type { MySignup, ParticipantField, SignupAct } from '@core/api';

const t = (key: string) => key;
const ACT_KEYS = new Set(['act_type', 'act_name', 'music', 'announcement', 'photo_video']);
const groupName: ParticipantField = {
  key: 'group_name',
  label: 'Nombre del grupo',
  kind: 'short_text',
  required: false,
  options: {},
};
// The Clausura with «Permite varios números»: the act's questions per act, the group's name once.
const fields: Array<ParticipantField> = [
  groupName,
  ...artistForm.fields.map(field => ({ ...field, per_act: ACT_KEYS.has(field.key) })),
];
const actFields = actFieldsOf(fields, true);
const signupFields = signupFieldsOf(fields, true).filter(field => field.kind !== 'people');

function act(overrides: Partial<SignupAct>): SignupAct {
  return {
    id: 'act-1',
    number: 1,
    title: 'Raíces',
    status: 'in_review',
    answers: [],
    raw_answers: { act_type: 'Lira', act_name: 'Raíces', music: { url: 'https://youtu.be/x' }, announcement: 'Hola' },
    editable: true,
    removable: true,
    ...overrides,
  };
}

const withActs: MySignup = {
  ...mySignup,
  allows_multiple_acts: true,
  raw_answers: { group_name: 'Las del sábado' },
  acts: [
    act({}),
    act({
      id: 'act-2',
      number: 2,
      title: 'Vuelo',
      status: 'not_approved',
      editable: false,
      removable: false,
      raw_answers: { act_type: 'Pole', act_name: 'Vuelo' },
    }),
  ],
};

describe('signup acts', () => {
  it('splits the questions asked once from those asked in each act, only when the form takes acts', () => {
    expect(actFields.map(field => field.key)).toEqual([...ACT_KEYS]);
    expect(signupFieldsOf(fields, true).map(field => field.key)).toEqual(['group_name', 'members']);
    expect(actFieldsOf(fields, false)).toEqual([]);
    expect(signupFieldsOf(fields, false)).toBe(fields);
  });

  it('starts a new signup with one empty act', () => {
    const values = initialSignupValues(fields, null, artistForm.registration_options, true);

    expect(values.acts).toHaveLength(1);
    expect(values.acts[0]).toMatchObject({ id: '', status: 'new', editable: true });
    expect(values.answers).not.toHaveProperty('act_name');
    expect(initialSignupValues(fields, null, artistForm.registration_options, false).acts).toEqual([]);
  });

  it('prefills each saved act and keeps a not approved act read-only', () => {
    const values = initialSignupValues(fields, withActs, artistForm.registration_options, true);

    expect(values.answers.group_name).toBe('Las del sábado');
    expect(values.acts.map(item => [item.id, item.answers.act_name, item.editable])).toEqual([
      ['act-1', 'Raíces', true],
      ['act-2', 'Vuelo', false],
    ]);
    expect(values.acts[0].answers.music).toEqual({ url: 'https://youtu.be/x', note: '' });
  });

  it('checks the required questions of each act it can still change, at the act path', () => {
    const values = initialSignupValues(fields, withActs, artistForm.registration_options, true);
    values.acts.push(newActDraft(actFields));

    const errors = validateSignup(values, signupFields, t, artistForm.registration_options[0], actFields);

    expect(errors['acts.2.answers.act_name']).toBe('validation:required');
    expect(errors['acts.2.answers.music.url']).toBe('validation:required');
    expect(Object.keys(errors).some(key => key.startsWith('acts.0.') || key.startsWith('acts.1.'))).toBe(false);
  });

  it('sends kept acts by id, a read-only act by id alone and a new act without id', () => {
    const values = initialSignupValues(fields, withActs, artistForm.registration_options, true);
    values.acts.push({
      ...newActDraft(actFields),
      answers: { ...newActDraft(actFields).answers, act_name: ' Fuego ' },
    });

    const payload = toSignupPayload(values, signupFields, { termsVersionId: null, actFields, allowsActs: true });

    expect(payload.answers).toEqual({ group_name: 'Las del sábado' });
    expect(payload.acts?.[0]).toMatchObject({ id: 'act-1', answers: { act_name: 'Raíces' } });
    expect(payload.acts?.[1]).toEqual({ id: 'act-2', answers: {} });
    expect(payload.acts?.[2]).not.toHaveProperty('id');
    expect(payload.acts?.[2].answers.act_name).toBe('Fuego');
  });

  it('carries the acts in the one signup body, and none for a form without acts', () => {
    const values = initialSignupValues(fields, null, artistForm.registration_options, true);
    const application = toSignupApplication(values, signupFields, {
      participantTypeId: 'type-1',
      termsVersionId: null,
      actFields,
      allowsActs: true,
    });
    const plain = toSignupApplication(
      initialSignupValues(artistForm.fields, null, artistForm.registration_options),
      artistForm.fields,
      { participantTypeId: 'type-1', termsVersionId: null },
    );

    expect(application.acts).toHaveLength(1);
    expect(plain).not.toHaveProperty('acts');
  });
});
