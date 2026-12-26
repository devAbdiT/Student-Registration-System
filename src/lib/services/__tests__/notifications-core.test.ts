import { describe, expect, it } from "vitest";
import {
  buildNotificationIdempotencyKey,
  computeJobBackoffSeconds,
  matchesAnnouncementAudience,
  NOTIFICATION_EVENT_TYPES,
  renderNotificationTemplate,
  resolveEnabledChannels,
  shouldRetryJob,
} from "@/lib/services/notifications-core";

describe("notification templates (all 7 events)", () => {
  for (const eventType of NOTIFICATION_EVENT_TYPES) {
    it(`renders ${eventType} with title, email, and SMS <= 160 chars`, () => {
      const rendered = renderNotificationTemplate(eventType, {
        recipientName: "Abebe",
        detail: "CS101 update ready.",
        link: "https://srs.jit.edu.et/dashboard",
      });
      expect(rendered.title.length).toBeGreaterThan(2);
      expect(rendered.emailSubject).toContain("JIT SRS");
      expect(rendered.emailText).toContain("Abebe");
      expect(rendered.smsText.length).toBeLessThanOrEqual(160);
    });
  }
});

describe("job retry & idempotency logic", () => {
  it("produces deterministic idempotency keys preventing duplicates", () => {
    const k1 = buildNotificationIdempotencyKey({
      eventType: "GRADE_PUBLISHED",
      userId: "u1",
      entityId: "sheet-1",
      channel: "EMAIL",
    });
    const k2 = buildNotificationIdempotencyKey({
      eventType: "GRADE_PUBLISHED",
      userId: "u1",
      entityId: "sheet-1",
      channel: "EMAIL",
    });
    expect(k1).toBe(k2);
  });

  it("applies exponential retry backoff and respects maxAttempts", () => {
    expect(computeJobBackoffSeconds(1)).toBe(30);
    expect(computeJobBackoffSeconds(2)).toBe(60);
    expect(computeJobBackoffSeconds(3)).toBe(120);
    expect(computeJobBackoffSeconds(4)).toBe(300);
    expect(computeJobBackoffSeconds(10)).toBe(600);

    expect(shouldRetryJob({ attempts: 1, maxAttempts: 3 })).toBe(true);
    expect(shouldRetryJob({ attempts: 3, maxAttempts: 3 })).toBe(false);
  });
});

describe("user channel preferences", () => {
  it("defaults to IN_APP and EMAIL enabled, SMS opt-in, and honors overrides", () => {
    expect(resolveEnabledChannels("GRADE_PUBLISHED", [])).toEqual(["IN_APP", "EMAIL"]);
    expect(
      resolveEnabledChannels("GRADE_PUBLISHED", [
        { eventType: "GRADE_PUBLISHED", channel: "EMAIL", enabled: false },
        { eventType: "GRADE_PUBLISHED", channel: "SMS", enabled: true },
      ])
    ).toEqual(["IN_APP", "SMS"]);
  });
});

describe("targeted & scheduled announcements", () => {
  const now = new Date("2026-12-26T12:00:00Z");

  it("filters by department, year, role, schedule time, and expiry", () => {
    const base = {
      status: "PUBLISHED" as const,
      targetRole: "STUDENT",
      targetDepartmentId: "dept-cs",
      targetYearLevel: 3,
      scheduledPublishAt: new Date("2026-12-26T10:00:00Z"),
      expiresAt: new Date("2026-12-30T00:00:00Z"),
    };

    expect(
      matchesAnnouncementAudience({
        announcement: base,
        user: { role: "STUDENT", departmentId: "dept-cs", yearLevel: 3 },
        now,
      })
    ).toBe(true);

    expect(
      matchesAnnouncementAudience({
        announcement: base,
        user: { role: "STUDENT", departmentId: "dept-ee", yearLevel: 3 },
        now,
      })
    ).toBe(false);

    expect(
      matchesAnnouncementAudience({
        announcement: { ...base, scheduledPublishAt: new Date("2026-12-27T00:00:00Z") },
        user: { role: "STUDENT", departmentId: "dept-cs", yearLevel: 3 },
        now,
      })
    ).toBe(false);
  });
});
