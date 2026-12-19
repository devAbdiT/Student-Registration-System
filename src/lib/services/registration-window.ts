import { prisma } from "@/lib/prisma";

export const ETHIOPIA_TIMEZONE = "Africa/Addis_Ababa";

export interface WindowCheck {
  isOpen: boolean;
  state: "UPCOMING" | "OPEN" | "CLOSED" | "UNCONFIGURED";
  openAt: Date | null;
  closeAt: Date | null;
  reason: string;
}

export interface RegistrationWindowStatus {
  timezone: typeof ETHIOPIA_TIMEZONE;
  checkedAt: Date;
  checkedAtEthiopian: string;
  semester: { id: string; name: string; isActive: boolean } | null;
  policy: {
    minCredits: number;
    maxCredits: number;
    allowWaitlist: boolean;
    requireAdvisorApproval: boolean;
    gradeSubmissionDeadline: Date | null;
  } | null;
  registration: WindowCheck;
  addDrop: WindowCheck;
}

/**
 * Formats any Date as a readable timestamp in Ethiopian time (Africa/Addis_Ababa).
 */
export function formatEthiopianDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ETHIOPIA_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

/**
 * Formats a Date into an HTML datetime-local string in Ethiopian time (UTC+03:00).
 */
export function toAddisAbabaInputValue(date: Date | null | undefined): string {
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ETHIOPIA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function evaluateWindow(
  label: string,
  openAt: Date,
  closeAt: Date,
  now: Date
): WindowCheck {
  const t = now.getTime();
  if (t < openAt.getTime()) {
    return {
      isOpen: false,
      state: "UPCOMING",
      openAt,
      closeAt,
      reason: `${label} opens on ${formatEthiopianDateTime(openAt)} (Africa/Addis_Ababa).`,
    };
  }
  if (t > closeAt.getTime()) {
    return {
      isOpen: false,
      state: "CLOSED",
      openAt,
      closeAt,
      reason: `${label} closed on ${formatEthiopianDateTime(closeAt)} (Africa/Addis_Ababa).`,
    };
  }
  return {
    isOpen: true,
    state: "OPEN",
    openAt,
    closeAt,
    reason: `${label} is open until ${formatEthiopianDateTime(closeAt)} (Africa/Addis_Ababa).`,
  };
}

/**
 * Single authoritative service that answers whether registration or add/drop
 * is currently open using Ethiopian time (Africa/Addis_Ababa).
 */
export async function getRegistrationWindowStatus(
  semesterId?: string,
  now: Date = new Date()
): Promise<RegistrationWindowStatus> {
  const semester = semesterId
    ? await prisma.semester.findUnique({
        where: { id: semesterId },
        select: {
          id: true,
          name: true,
          isActive: true,
          registrationPolicy: true,
        },
      })
    : await prisma.semester.findFirst({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          isActive: true,
          registrationPolicy: true,
        },
      });

  const checkedAtEthiopian = formatEthiopianDateTime(now);

  if (!semester || !semester.registrationPolicy) {
    const reason = !semester
      ? "No active semester is configured."
      : `No registration policy is configured for ${semester.name}.`;

    const unconfigured: WindowCheck = {
      isOpen: false,
      state: "UNCONFIGURED",
      openAt: null,
      closeAt: null,
      reason,
    };

    return {
      timezone: ETHIOPIA_TIMEZONE,
      checkedAt: now,
      checkedAtEthiopian,
      semester: semester
        ? { id: semester.id, name: semester.name, isActive: semester.isActive }
        : null,
      policy: null,
      registration: unconfigured,
      addDrop: unconfigured,
    };
  }

  const p = semester.registrationPolicy;

  return {
    timezone: ETHIOPIA_TIMEZONE,
    checkedAt: now,
    checkedAtEthiopian,
    semester: {
      id: semester.id,
      name: semester.name,
      isActive: semester.isActive,
    },
    policy: {
      minCredits: p.minCredits,
      maxCredits: p.maxCredits,
      allowWaitlist: p.allowWaitlist,
      requireAdvisorApproval: p.requireAdvisorApproval,
      gradeSubmissionDeadline: p.gradeSubmissionDeadline,
    },
    registration: evaluateWindow(
      "Registration",
      p.registrationOpenAt,
      p.registrationCloseAt,
      now
    ),
    addDrop: evaluateWindow("Add/drop", p.addDropOpenAt, p.addDropCloseAt, now),
  };
}
