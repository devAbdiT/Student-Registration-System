import { CalendarSettingsManager } from "@/components/admin/calendar-settings-manager";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  formatEthiopianDateTime,
  getRegistrationWindowStatus,
  toAddisAbabaInputValue,
} from "@/lib/services/registration-window";

export default async function CalendarSettingsPage() {
  await requirePageRole(["ADMIN", "REGISTRAR"]);

  const [events, years, semesters, liveStatus] = await Promise.all([
    prisma.calendarEvent.findMany({
      orderBy: { startDate: "asc" },
      select: {
        id: true,
        title: true,
        description: true,
        eventType: true,
        status: true,
        academicYearId: true,
        academicYear: { select: { label: true } },
        semesterId: true,
        semester: { select: { name: true } },
        startDate: true,
        endDate: true,
      },
    }),
    prisma.academicYear.findMany({
      orderBy: { startDate: "desc" },
      select: { id: true, label: true },
    }),
    prisma.semester.findMany({
      orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      select: {
        id: true,
        name: true,
        isActive: true,
        registrationPolicy: {
          select: {
            minCredits: true,
            maxCredits: true,
            registrationOpenAt: true,
            registrationCloseAt: true,
            addDropOpenAt: true,
            addDropCloseAt: true,
            gradeSubmissionDeadline: true,
            allowWaitlist: true,
            requireAdvisorApproval: true,
          },
        },
      },
    }),
    getRegistrationWindowStatus(),
  ]);

  return (
    <PageContainer
      title="Academic Calendar & Registration Settings"
      description="Manage academic calendar events and semester registration/add-drop windows in Ethiopian time (Africa/Addis_Ababa)."
    >
      <CalendarSettingsManager
        events={events.map((ev) => ({
          id: ev.id,
          title: ev.title,
          description: ev.description,
          eventType: ev.eventType,
          status: ev.status,
          academicYearId: ev.academicYearId,
          academicYearLabel: ev.academicYear?.label ?? null,
          semesterId: ev.semesterId,
          semesterName: ev.semester?.name ?? null,
          startDateInput: toAddisAbabaInputValue(ev.startDate),
          endDateInput: toAddisAbabaInputValue(ev.endDate),
          startDateLabel: formatEthiopianDateTime(ev.startDate),
          endDateLabel: formatEthiopianDateTime(ev.endDate),
        }))}
        years={years}
        semesters={semesters.map((s) => ({
          id: s.id,
          name: s.name,
          isActive: s.isActive,
          policy: s.registrationPolicy
            ? {
                minCredits: s.registrationPolicy.minCredits,
                maxCredits: s.registrationPolicy.maxCredits,
                registrationOpenAt: toAddisAbabaInputValue(
                  s.registrationPolicy.registrationOpenAt
                ),
                registrationCloseAt: toAddisAbabaInputValue(
                  s.registrationPolicy.registrationCloseAt
                ),
                addDropOpenAt: toAddisAbabaInputValue(
                  s.registrationPolicy.addDropOpenAt
                ),
                addDropCloseAt: toAddisAbabaInputValue(
                  s.registrationPolicy.addDropCloseAt
                ),
                gradeSubmissionDeadline: toAddisAbabaInputValue(
                  s.registrationPolicy.gradeSubmissionDeadline
                ),
                allowWaitlist: s.registrationPolicy.allowWaitlist,
                requireAdvisorApproval:
                  s.registrationPolicy.requireAdvisorApproval,
              }
            : null,
        }))}
        liveWindow={{
          checkedAtEthiopian: liveStatus.checkedAtEthiopian,
          semesterName: liveStatus.semester?.name ?? null,
          registrationOpen: liveStatus.registration.isOpen,
          registrationReason: liveStatus.registration.reason,
          addDropOpen: liveStatus.addDrop.isOpen,
          addDropReason: liveStatus.addDrop.reason,
        }}
      />
    </PageContainer>
  );
}
