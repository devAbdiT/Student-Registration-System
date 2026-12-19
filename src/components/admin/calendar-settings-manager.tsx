"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createCalendarEventAction,
  deleteCalendarEventAction,
  updateCalendarEventAction,
  upsertRegistrationPolicyAction,
} from "@/actions/calendar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CALENDAR_EVENT_STATUSES,
  CALENDAR_EVENT_TYPES,
} from "@/lib/validations/calendar";
import type {
  CalendarEventStatus,
  CalendarEventType,
} from "@/generated/prisma/client";

export interface CalendarEventRow {
  id: string;
  title: string;
  description: string | null;
  eventType: CalendarEventType;
  status: CalendarEventStatus;
  academicYearId: string | null;
  academicYearLabel: string | null;
  semesterId: string | null;
  semesterName: string | null;
  startDateInput: string;
  endDateInput: string;
  startDateLabel: string;
  endDateLabel: string;
}

export interface SemesterPolicyRow {
  id: string;
  name: string;
  isActive: boolean;
  policy: {
    minCredits: number;
    maxCredits: number;
    registrationOpenAt: string;
    registrationCloseAt: string;
    addDropOpenAt: string;
    addDropCloseAt: string;
    gradeSubmissionDeadline: string;
    allowWaitlist: boolean;
    requireAdvisorApproval: boolean;
  } | null;
}

export interface LiveWindowBanner {
  checkedAtEthiopian: string;
  semesterName: string | null;
  registrationOpen: boolean;
  registrationReason: string;
  addDropOpen: boolean;
  addDropReason: string;
}

export function CalendarSettingsManager({
  events,
  years,
  semesters,
  liveWindow,
}: {
  events: CalendarEventRow[];
  years: Array<{ id: string; label: string }>;
  semesters: SemesterPolicyRow[];
  liveWindow: LiveWindowBanner;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Policy form state
  const defaultSemester =
    semesters.find((s) => s.isActive) ?? semesters[0] ?? null;
  const [policySemesterId, setPolicySemesterId] = useState(
    defaultSemester?.id ?? ""
  );
  const [minCredits, setMinCredits] = useState(
    String(defaultSemester?.policy?.minCredits ?? 12)
  );
  const [maxCredits, setMaxCredits] = useState(
    String(defaultSemester?.policy?.maxCredits ?? 21)
  );
  const [regOpen, setRegOpen] = useState(
    defaultSemester?.policy?.registrationOpenAt ?? ""
  );
  const [regClose, setRegClose] = useState(
    defaultSemester?.policy?.registrationCloseAt ?? ""
  );
  const [addOpen, setAddOpen] = useState(
    defaultSemester?.policy?.addDropOpenAt ?? ""
  );
  const [addClose, setAddClose] = useState(
    defaultSemester?.policy?.addDropCloseAt ?? ""
  );
  const [gradeDeadline, setGradeDeadline] = useState(
    defaultSemester?.policy?.gradeSubmissionDeadline ?? ""
  );
  const [allowWaitlist, setAllowWaitlist] = useState(
    defaultSemester?.policy?.allowWaitlist ?? true
  );
  const [requireAdvisorApproval, setRequireAdvisorApproval] = useState(
    defaultSemester?.policy?.requireAdvisorApproval ?? false
  );

  function loadSemesterPolicy(semId: string) {
    setPolicySemesterId(semId);
    const sem = semesters.find((s) => s.id === semId);
    setMinCredits(String(sem?.policy?.minCredits ?? 12));
    setMaxCredits(String(sem?.policy?.maxCredits ?? 21));
    setRegOpen(sem?.policy?.registrationOpenAt ?? "");
    setRegClose(sem?.policy?.registrationCloseAt ?? "");
    setAddOpen(sem?.policy?.addDropOpenAt ?? "");
    setAddClose(sem?.policy?.addDropCloseAt ?? "");
    setGradeDeadline(sem?.policy?.gradeSubmissionDeadline ?? "");
    setAllowWaitlist(sem?.policy?.allowWaitlist ?? true);
    setRequireAdvisorApproval(sem?.policy?.requireAdvisorApproval ?? false);
  }

  // Event form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] =
    useState<CalendarEventType>("REGISTRATION");
  const [status, setStatus] = useState<CalendarEventStatus>("PUBLISHED");
  const [academicYearId, setAcademicYearId] = useState(years[0]?.id ?? "");
  const [semesterId, setSemesterId] = useState(defaultSemester?.id ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  function resetEventForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setEventType("REGISTRATION");
    setStatus("PUBLISHED");
    setAcademicYearId(years[0]?.id ?? "");
    setSemesterId(defaultSemester?.id ?? "");
    setStartDate("");
    setEndDate("");
  }

  function startEdit(ev: CalendarEventRow) {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDescription(ev.description ?? "");
    setEventType(ev.eventType);
    setStatus(ev.status);
    setAcademicYearId(ev.academicYearId ?? "");
    setSemesterId(ev.semesterId ?? "");
    setStartDate(ev.startDateInput);
    setEndDate(ev.endDateInput);
  }

  function handleSavePolicy(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertRegistrationPolicyAction({
        semesterId: policySemesterId,
        minCredits: Number(minCredits),
        maxCredits: Number(maxCredits),
        registrationOpenAt: regOpen,
        registrationCloseAt: regClose,
        addDropOpenAt: addOpen,
        addDropCloseAt: addClose,
        gradeSubmissionDeadline: gradeDeadline || undefined,
        allowWaitlist,
        requireAdvisorApproval,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function handleSaveEvent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const payload = {
        id: editingId ?? undefined,
        title,
        description: description || undefined,
        eventType,
        status,
        academicYearId: academicYearId || undefined,
        semesterId: semesterId || undefined,
        startDate,
        endDate,
      };
      const res = editingId
        ? await updateCalendarEventAction(payload)
        : await createCalendarEventAction(payload);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      resetEventForm();
      router.refresh();
    });
  }

  function handleDeleteEvent(id: string) {
    startTransition(async () => {
      const res = await deleteCalendarEventAction({ id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      if (editingId === id) resetEventForm();
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Live Window Status */}
      <Card className="border-primary/20 bg-surface">
        <CardHeader>
          <CardTitle>Live Window Status (Africa/Addis_Ababa)</CardTitle>
          <CardDescription>
            Checked at {liveWindow.checkedAtEthiopian} EAT
            {liveWindow.semesterName ? ` · ${liveWindow.semesterName}` : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Registration</span>
              <span
                className={
                  liveWindow.registrationOpen
                    ? "rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                    : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                }
              >
                {liveWindow.registrationOpen ? "OPEN" : "CLOSED"}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {liveWindow.registrationReason}
            </p>
          </div>

          <div className="rounded-md border border-border bg-card p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">Add / Drop</span>
              <span
                className={
                  liveWindow.addDropOpen
                    ? "rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                    : "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                }
              >
                {liveWindow.addDropOpen ? "OPEN" : "CLOSED"}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {liveWindow.addDropReason}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Registration Settings per Semester */}
      <Card>
        <CardHeader>
          <CardTitle>Registration Settings per Semester</CardTitle>
          <CardDescription>
            All dates and times are interpreted as Ethiopian time
            (Africa/Addis_Ababa, UTC+03:00). Advisor approval defaults to off.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {semesters.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Create a semester before configuring registration settings.
            </p>
          ) : (
            <form onSubmit={handleSavePolicy} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <label
                    htmlFor="policy-semester"
                    className="text-xs font-medium"
                  >
                    Semester
                  </label>
                  <select
                    id="policy-semester"
                    value={policySemesterId}
                    onChange={(e) => loadSemesterPolicy(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                  >
                    {semesters.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.isActive ? " (Active)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="min-credits" className="text-xs font-medium">
                    Min Credits
                  </label>
                  <Input
                    id="min-credits"
                    type="number"
                    min={1}
                    max={40}
                    value={minCredits}
                    onChange={(e) => setMinCredits(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="max-credits" className="text-xs font-medium">
                    Max Credits
                  </label>
                  <Input
                    id="max-credits"
                    type="number"
                    min={1}
                    max={40}
                    value={maxCredits}
                    onChange={(e) => setMaxCredits(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="reg-open" className="text-xs font-medium">
                    Registration Opens (EAT)
                  </label>
                  <Input
                    id="reg-open"
                    type="datetime-local"
                    value={regOpen}
                    onChange={(e) => setRegOpen(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="reg-close" className="text-xs font-medium">
                    Registration Closes (EAT)
                  </label>
                  <Input
                    id="reg-close"
                    type="datetime-local"
                    value={regClose}
                    onChange={(e) => setRegClose(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="add-open" className="text-xs font-medium">
                    Add/Drop Opens (EAT)
                  </label>
                  <Input
                    id="add-open"
                    type="datetime-local"
                    value={addOpen}
                    onChange={(e) => setAddOpen(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="add-close" className="text-xs font-medium">
                    Add/Drop Closes (EAT)
                  </label>
                  <Input
                    id="add-close"
                    type="datetime-local"
                    value={addClose}
                    onChange={(e) => setAddClose(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label
                    htmlFor="grade-deadline"
                    className="text-xs font-medium"
                  >
                    Grade Submission Deadline (EAT, optional)
                  </label>
                  <Input
                    id="grade-deadline"
                    type="datetime-local"
                    value={gradeDeadline}
                    onChange={(e) => setGradeDeadline(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowWaitlist}
                    onChange={(e) => setAllowWaitlist(e.target.checked)}
                  />
                  Allow waitlist when offerings are full
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={requireAdvisorApproval}
                    onChange={(e) =>
                      setRequireAdvisorApproval(e.target.checked)
                    }
                  />
                  Require advisor approval (default off)
                </label>
              </div>

              <Button type="submit" disabled={isPending}>
                Save Registration Settings
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Calendar Events Create / Edit */}
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? "Edit Calendar Event" : "Create Calendar Event"}
          </CardTitle>
          <CardDescription>
            Manage academic calendar events (dates in Africa/Addis_Ababa time).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveEvent} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1 sm:col-span-2 lg:col-span-1">
                <label htmlFor="ev-title" className="text-xs font-medium">
                  Title
                </label>
                <Input
                  id="ev-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Course Registration Opens"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-type" className="text-xs font-medium">
                  Type
                </label>
                <select
                  id="ev-type"
                  value={eventType}
                  onChange={(e) =>
                    setEventType(e.target.value as CalendarEventType)
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {CALENDAR_EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-status" className="text-xs font-medium">
                  Status
                </label>
                <select
                  id="ev-status"
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as CalendarEventStatus)
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {CALENDAR_EVENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-year" className="text-xs font-medium">
                  Academic Year
                </label>
                <select
                  id="ev-year"
                  value={academicYearId}
                  onChange={(e) => setAcademicYearId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">Not specified</option>
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-semester" className="text-xs font-medium">
                  Semester
                </label>
                <select
                  id="ev-semester"
                  value={semesterId}
                  onChange={(e) => setSemesterId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">Not specified</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-desc" className="text-xs font-medium">
                  Description (optional)
                </label>
                <Input
                  id="ev-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional details"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-start" className="text-xs font-medium">
                  Start Date (EAT)
                </label>
                <Input
                  id="ev-start"
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ev-end" className="text-xs font-medium">
                  End Date (EAT)
                </label>
                <Input
                  id="ev-end"
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={isPending}>
                {editingId ? "Update Event" : "Create Event"}
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetEventForm}
                >
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Calendar Events List */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Calendar Events</CardTitle>
          <CardDescription>
            All events ordered by start date (Africa/Addis_Ababa).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No calendar events recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader className="bg-surface">
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Year / Semester</TableHead>
                    <TableHead>Dates (EAT)</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell>
                        <p className="font-medium">{ev.title}</p>
                        {ev.description && (
                          <p className="text-xs text-muted-foreground">
                            {ev.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>{ev.eventType}</TableCell>
                      <TableCell>
                        <p className="text-xs">
                          {ev.academicYearLabel ?? "—"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {ev.semesterName ?? "—"}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <p>{ev.startDateLabel}</p>
                        <p className="text-muted-foreground">
                          to {ev.endDateLabel}
                        </p>
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            ev.status === "PUBLISHED"
                              ? "inline-flex rounded-full bg-success px-2 py-0.5 text-xs font-medium text-success-foreground"
                              : ev.status === "CANCELLED"
                                ? "inline-flex rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground"
                                : "inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                          }
                        >
                          {ev.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => startEdit(ev)}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => handleDeleteEvent(ev.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
