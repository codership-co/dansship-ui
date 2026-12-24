export interface NotificationConfig {
  type: string;
  enabled: boolean;
  lead_time_hours: number | null;
  lead_time_days: number | null;
  /** Whether `lead_time_hours` changes when this type is sent. */
  uses_lead_time_hours: boolean;
  description?: string;
}

/** The API replaces the three values: send the current lead times when only turning a type on or off. */
export type UpdateNotificationConfigPayload = Pick<
  NotificationConfig,
  'enabled' | 'lead_time_hours' | 'lead_time_days'
>;

export interface NotificationPreference {
  type: string;
  /** Whether the person gets it today: their choice or, without one, the API's default audience. */
  enabled: boolean;
}
