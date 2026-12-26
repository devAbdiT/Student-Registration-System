/**
 * Pure, DB-free notification templates, channel preferences, idempotency keys,
 * retry backoff, and targeted announcement audience matching (Phase P7).
 */

export const NOTIFICATION_EVENT_TYPES = [
  "REGISTRATION_CONFIRMED",
  "WAITLIST_PROMOTED",
  "REQUEST_DECISION",
  "GRADE_PUBLISHED",
  "HIGH_PRIORITY_ANNOUNCEMENT",
  "DEADLINE_REMINDER",
  "FEEDBACK_RESPONSE",
] as const;

export type NotificationEventTypeValue = (typeof NOTIFICATION_EVENT_TYPES)[number];
export type NotificationChannelValue = "IN_APP" | "EMAIL" | "SMS";

export interface RenderedNotification {
  title: string;
  message: string;
  emailSubject: string;
  emailText: string;
  smsText: string;
}

export function renderNotificationTemplate(
  eventType: NotificationEventTypeValue,
  context: { recipientName: string; detail: string; link?: string }
): RenderedNotification {
  const prefix = `Hello ${context.recipientName}, `;
  const linkLine = context.link ? `\nOpen: ${context.link}` : "";

  const meta: Record<NotificationEventTypeValue, { title: string; subject: string }> = {
    REGISTRATION_CONFIRMED: {
      title: "Registration Confirmed",
      subject: "JIT SRS — Course Registration Confirmed",
    },
    WAITLIST_PROMOTED: {
      title: "Promoted from Waitlist",
      subject: "JIT SRS — Seat Available (Enrolled from Waitlist)",
    },
    REQUEST_DECISION: {
      title: "Add/Drop Request Update",
      subject: "JIT SRS — Decision on Your Add/Drop Request",
    },
    GRADE_PUBLISHED: {
      title: "Grades Published",
      subject: "JIT SRS — New Published Grades Available",
    },
    HIGH_PRIORITY_ANNOUNCEMENT: {
      title: "Important Announcement",
      subject: "JIT SRS — High-Priority Announcement",
    },
    DEADLINE_REMINDER: {
      title: "Upcoming Academic Deadline",
      subject: "JIT SRS — Deadline Reminder",
    },
    FEEDBACK_RESPONSE: {
      title: "Feedback Response",
      subject: "JIT SRS — Staff Replied to Your Feedback",
    },
  };

  const entry = meta[eventType];
  return {
    title: entry.title,
    message: context.detail,
    emailSubject: entry.subject,
    emailText: `${prefix}${context.detail}${linkLine}\n\n— JIT Student Registration System`,
    smsText: `JIT SRS: ${entry.title} — ${context.detail}`.slice(0, 160),
  };
}

/**
 * Deterministic key so re-running the same job never sends duplicate messages.
 */
export function buildNotificationIdempotencyKey(params: {
  eventType: NotificationEventTypeValue;
  userId: string;
  entityId: string;
  channel: NotificationChannelValue;
}): string {
  return `${params.eventType}:${params.userId}:${params.entityId}:${params.channel}`;
}

/**
 * Exponential backoff delay (in seconds) between retries.
 */
export function computeJobBackoffSeconds(attempt: number): number {
  if (attempt <= 1) return 30;
  if (attempt === 2) return 60;
  if (attempt === 3) return 120;
  if (attempt === 4) return 300;
  return 600;
}

export function shouldRetryJob(params: {
  attempts: number;
  maxAttempts: number;
}): boolean {
  return params.attempts < params.maxAttempts;
}

/**
 * Resolves enabled channels for an event.
 * Default policy: IN_APP and EMAIL enabled; SMS opt-in unless user enables it.
 */
export function resolveEnabledChannels(
  eventType: NotificationEventTypeValue,
  preferences: Array<{
    eventType: NotificationEventTypeValue;
    channel: NotificationChannelValue;
    enabled: boolean;
  }>
): NotificationChannelValue[] {
  const defaults: Record<NotificationChannelValue, boolean> = {
    IN_APP: true,
    EMAIL: true,
    SMS: false,
  };

  for (const pref of preferences) {
    if (pref.eventType === eventType) {
      defaults[pref.channel] = pref.enabled;
    }
  }

  return (["IN_APP", "EMAIL", "SMS"] as const).filter((ch) => defaults[ch]);
}

/**
 * Checks whether a published (or scheduled) announcement should be shown to a user.
 */
export function matchesAnnouncementAudience(params: {
  announcement: {
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    targetRole: string | null;
    targetDepartmentId: string | null;
    targetYearLevel: number | null;
    scheduledPublishAt: Date | null;
    expiresAt: Date | null;
  };
  user: {
    role: string;
    departmentId: string | null;
    yearLevel: number | null;
  };
  now: Date;
}): boolean {
  const { announcement: ann, user, now } = params;
  if (ann.status !== "PUBLISHED") return false;
  if (ann.scheduledPublishAt && ann.scheduledPublishAt.getTime() > now.getTime()) {
    return false;
  }
  if (ann.expiresAt && ann.expiresAt.getTime() <= now.getTime()) {
    return false;
  }
  if (ann.targetRole && ann.targetRole !== user.role) return false;
  if (ann.targetDepartmentId && ann.targetDepartmentId !== user.departmentId) {
    return false;
  }
  if (ann.targetYearLevel !== null && ann.targetYearLevel !== user.yearLevel) {
    return false;
  }
  return true;
}
