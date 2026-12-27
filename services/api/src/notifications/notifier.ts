/**
 * Notification abstraction for responder offers and coordinator escalations.
 * Later, Firebase Cloud Messaging (FCM) for mobile push and an Indian SMS gateway
 * (e.g., MSG91/Twilio) plug in here without changing dispatch logic.
 */
export interface NotificationAdapter {
  notifyOffer(input: { caseId: string; organizationId: string; round: number }): Promise<void>;
  notifyNeedsHumanReview(input: { caseId: string; reason: string }): Promise<void>;
}

/**
 * Safe console logger adapter: logs ONLY IDs and round/reason, NEVER personal data.
 */
export class ConsoleNotificationAdapter implements NotificationAdapter {
  async notifyOffer(input: {
    caseId: string;
    organizationId: string;
    round: number;
  }): Promise<void> {
    console.log('[notify] Offer created', {
      caseId: input.caseId,
      organizationId: input.organizationId,
      round: input.round,
    });
  }

  async notifyNeedsHumanReview(input: { caseId: string; reason: string }): Promise<void> {
    console.log('[notify] Case flagged for human review', {
      caseId: input.caseId,
      reason: input.reason,
    });
  }
}
