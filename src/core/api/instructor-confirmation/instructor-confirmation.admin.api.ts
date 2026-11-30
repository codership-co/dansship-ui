import { HttpClient } from 'polpo-http-client';

import {
  type InstructorConfirmationRuleInput,
  type InstructorConfirmationRules,
  type InstructorConfirmationSettings,
  type InstructorConfirmationSettingsUpdate,
} from './instructor-confirmation.models';

import { DansshipAPIError } from '@core/api';

export class InstructorConfirmationAdminAPI {
  constructor(private readonly httpClient: HttpClient<DansshipAPIError>) {}

  /** General rule; needs `manage:notification`. */
  async getSettings() {
    return this.httpClient.callNoError<InstructorConfirmationSettings>({
      path: '/admin/instructor-confirmation/settings',
      method: 'GET',
    });
  }

  async updateSettings(payload: InstructorConfirmationSettingsUpdate) {
    return this.httpClient.callNoError<InstructorConfirmationSettings, InstructorConfirmationSettingsUpdate>({
      path: '/admin/instructor-confirmation/settings',
      method: 'PUT',
      data: payload,
    });
  }

  /** One instructor's exceptions; needs `manage:instructor`. */
  async getRules(instructorProfileId: string) {
    return this.httpClient.callNoError<InstructorConfirmationRules>({
      path: `/admin/instructors/${instructorProfileId}/confirmation-rules`,
      method: 'GET',
    });
  }

  /** Replaces the whole set in one transaction (an empty list = general rule only). */
  async replaceRules(instructorProfileId: string, rules: Array<InstructorConfirmationRuleInput>) {
    return this.httpClient.callNoError<InstructorConfirmationRules, { rules: Array<InstructorConfirmationRuleInput> }>({
      path: `/admin/instructors/${instructorProfileId}/confirmation-rules`,
      method: 'PUT',
      data: { rules },
    });
  }
}
