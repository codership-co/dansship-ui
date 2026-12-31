import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type {
  AddClassPayload,
  AgendaEvent,
  CancelPublishedClassPayload,
  EditPublishedClassPayload,
  GenerateWeekPayload,
  GetAgendaEventsPayload,
  GetInstructorClassesPayload,
  GetWeeksPayload,
  InstructorClassesPage,
  ScheduledClass,
  ScheduleWeek,
  UpdateClassPayload,
} from './schedules.models';

export class SchedulesAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getInstructorClasses(userId: string, payload: GetInstructorClassesPayload) {
    return this.httpClient.callNoError<InstructorClassesPage>({
      path: `/admin/schedules/instructors/${userId}/classes`,
      method: 'GET',
      params: payload,
    });
  }

  async getWeeks(payload: GetWeeksPayload = {}) {
    return this.httpClient.callNoError<Array<ScheduleWeek>>({
      path: '/admin/schedules/weeks',
      method: 'GET',
      params: payload,
    });
  }

  async getWeekDetail(id: string) {
    return this.httpClient.callNoError<ScheduleWeek>({
      path: `/admin/schedules/weeks/${id}`,
      method: 'GET',
    });
  }

  async getAgendaEvents(payload: GetAgendaEventsPayload) {
    return this.httpClient.callNoError<Array<AgendaEvent>>({
      path: '/admin/agenda/events',
      method: 'GET',
      params: payload,
    });
  }

  /** `generatedAt` is the one of the week on screen: the API refuses if the draft was generated again. */
  async publishWeek(weekId: string, generatedAt: string | null) {
    return this.httpClient.callNoError<ScheduleWeek>({
      path: `/admin/schedules/weeks/${weekId}/publish`,
      method: 'POST',
      data: { generated_at: generatedAt },
    });
  }

  async archiveWeek(weekId: string) {
    return this.httpClient.callNoError<ScheduleWeek>({
      path: `/admin/schedules/weeks/${weekId}/archive`,
      method: 'POST',
    });
  }

  /** Builds the draft of a future week from a template (ADR-092). */
  async generateWeek(payload: GenerateWeekPayload) {
    return this.httpClient.callNoError<ScheduleWeek, GenerateWeekPayload>({
      path: '/admin/schedules/weeks/generate',
      method: 'POST',
      data: payload,
    });
  }

  async dropPendingClass(weekId: string, pendingClassId: string) {
    return this.httpClient.callNoError({
      path: `/admin/schedules/weeks/${weekId}/pending-classes/${pendingClassId}`,
      method: 'DELETE',
    });
  }

  async addClass(payload: AddClassPayload) {
    return this.httpClient.callNoError<ScheduledClass, AddClassPayload>({
      path: '/admin/schedules/classes',
      method: 'POST',
      data: payload,
    });
  }

  async updateClass(weekId: string, classId: string, payload: UpdateClassPayload) {
    return this.httpClient.callNoError<ScheduledClass, UpdateClassPayload>({
      path: `/admin/schedules/weeks/${weekId}/classes/${classId}`,
      method: 'PUT',
      data: payload,
    });
  }

  async removeClass(weekId: string, classId: string) {
    return this.httpClient.callNoError({
      path: `/admin/schedules/weeks/${weekId}/classes/${classId}`,
      method: 'DELETE',
    });
  }

  async editPublishedClass(weekId: string, classId: string, payload: EditPublishedClassPayload) {
    return this.httpClient.callNoError<ScheduledClass, EditPublishedClassPayload>({
      path: `/admin/schedules/weeks/${weekId}/classes/${classId}/published-edit`,
      method: 'PUT',
      data: payload,
    });
  }

  async cancelPublishedClass(weekId: string, classId: string, payload: CancelPublishedClassPayload = {}) {
    return this.httpClient.callNoError<ScheduledClass, CancelPublishedClassPayload>({
      path: `/admin/schedules/weeks/${weekId}/classes/${classId}/published-cancel`,
      method: 'POST',
      data: payload,
    });
  }
}
