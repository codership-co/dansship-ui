import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  ScheduleHolidayRule,
  ScheduleSpecialDay,
  ScheduleTemplate,
  ScheduleTemplateClass,
  ScheduleTemplateClassPayload,
  ScheduleTemplateSummary,
  SpecialDayPayload,
} from './schedule-templates.models';

const TEMPLATES = '/admin/schedules/templates';
const SPECIAL_DAYS = '/admin/schedules/special-days';
const HOLIDAY_RULE = '/admin/schedules/holiday-rule';

/** Schedule templates, holidays and special dates (ADR-092). */
export class ScheduleTemplatesAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async list() {
    return this.httpClient.callNoError<Array<ScheduleTemplateSummary>>({ path: TEMPLATES, method: 'GET' });
  }

  async get(id: string) {
    return this.httpClient.callNoError<ScheduleTemplate>({ path: `${TEMPLATES}/${id}`, method: 'GET' });
  }

  async create(name: string) {
    return this.httpClient.callNoError<ScheduleTemplate>({ path: TEMPLATES, method: 'POST', data: { name } });
  }

  async rename(id: string, name: string) {
    return this.httpClient.callNoError<ScheduleTemplate>({
      path: `${TEMPLATES}/${id}`,
      method: 'PATCH',
      data: { name },
    });
  }

  async activate(id: string) {
    return this.httpClient.callNoError<ScheduleTemplate>({ path: `${TEMPLATES}/${id}/activate`, method: 'POST' });
  }

  async remove(id: string) {
    return this.httpClient.callNoError({ path: `${TEMPLATES}/${id}`, method: 'DELETE' });
  }

  /** Adds the class, or replaces it when `classId` is given. */
  async saveClass(id: string, payload: ScheduleTemplateClassPayload, classId?: string) {
    return this.httpClient.callNoError<ScheduleTemplateClass, ScheduleTemplateClassPayload>({
      path: `${TEMPLATES}/${id}/classes${classId ? `/${classId}` : ''}`,
      method: classId ? 'PUT' : 'POST',
      data: payload,
    });
  }

  async removeClass(id: string, classId: string) {
    return this.httpClient.callNoError({ path: `${TEMPLATES}/${id}/classes/${classId}`, method: 'DELETE' });
  }

  /** Holidays and marked dates between two days (yyyy-MM-dd), both included. */
  async getSpecialDays(from: string, to: string) {
    return this.httpClient.callNoError<Array<ScheduleSpecialDay>>({
      path: SPECIAL_DAYS,
      method: 'GET',
      params: { from, to },
    });
  }

  async setSpecialDay(date: string, payload: SpecialDayPayload) {
    return this.httpClient.callNoError<ScheduleSpecialDay, SpecialDayPayload>({
      path: `${SPECIAL_DAYS}/${date}`,
      method: 'PUT',
      data: payload,
    });
  }

  async clearSpecialDay(date: string) {
    return this.httpClient.callNoError({ path: `${SPECIAL_DAYS}/${date}`, method: 'DELETE' });
  }

  async getHolidayRule() {
    return this.httpClient.callNoError<ScheduleHolidayRule>({ path: HOLIDAY_RULE, method: 'GET' });
  }

  async saveHolidayRule(payload: ScheduleHolidayRule) {
    return this.httpClient.callNoError<ScheduleHolidayRule, ScheduleHolidayRule>({
      path: HOLIDAY_RULE,
      method: 'PUT',
      data: payload,
    });
  }
}
