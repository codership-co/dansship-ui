import { HttpClient } from 'polpo-http-client';

import { DansshipAPIError } from '@core/api';

import type { GoalOptions, GoalPayload, PersonGoal } from './goals.models';

export class GoalsAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  async getOptions() {
    return this.httpClient.callNoError<GoalOptions>({ path: '/goal-options', method: 'GET' });
  }

  async chooseMine(goal: GoalPayload) {
    return this.httpClient.callNoError<PersonGoal, GoalPayload>({ path: '/me/goal', method: 'PUT', data: goal });
  }
}
