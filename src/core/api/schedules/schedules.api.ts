import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type { ClassFinderResponse, UpcomingWeekResponse } from './schedules.models';
import type { PublishedClass } from '../bookings/bookings.models';

export class SchedulesAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getPublishedClassesByRange(
    startAt: string,
    endAt: string,
    attendeeUserId?: string,
    /** Also the classes of archived weeks. Only for the admin with bookings permission (ADR-024). */
    includeArchived = false,
  ) {
    return this.httpClient.callNoError<Array<PublishedClass>>({
      path: '/schedules/classes',
      method: 'GET',
      params: {
        start_at: startAt,
        end_at: endAt,
        ...(attendeeUserId ? { attendee_user_id: attendeeUserId } : {}),
        ...(includeArchived ? { include_archived: true } : {}),
      },
    });
  }

  async getUpcomingWeek(fromWeek?: string, attendeeUserId?: string) {
    return this.httpClient.callNoError<UpcomingWeekResponse<PublishedClass>>({
      path: '/schedules/upcoming-week',
      method: 'GET',
      params: {
        ...(fromWeek ? { from: fromWeek } : {}),
        ...(attendeeUserId ? { attendee_user_id: attendeeUserId } : {}),
      },
    });
  }

  async getClassFinder() {
    return this.httpClient.callNoError<ClassFinderResponse>({
      path: '/schedules/class-finder',
      method: 'GET',
    });
  }

  /** Every published date from now on of these catalog classes, without cancelled ones. */
  async getUpcomingClasses(classDefinitionIds: Array<string>) {
    const query = new URLSearchParams(classDefinitionIds.map(id => ['class_definition_id', id]));

    return this.httpClient.callNoError<Array<PublishedClass>>({
      path: `/schedules/upcoming-classes?${query.toString()}`,
      method: 'GET',
    });
  }
}
