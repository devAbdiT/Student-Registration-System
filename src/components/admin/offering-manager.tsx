"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  addScheduleSlotAction,
  assignInstructorAction,
  createOfferingAction,
  removeScheduleSlotAction,
  unassignInstructorAction,
  updateOfferingCapacityAction,
} from "@/actions/offerings";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DAYS_OF_WEEK, SLOT_TYPES } from "@/lib/validations/offerings";
import type { DayOfWeek } from "@/generated/prisma/client";

export interface OfferingAdminItem {
  id: string;
  section: string;
  capacity: number;
  enrolledCount: number;
  isOpen: boolean;
  course: { id: string; code: string; title: string; credits: number };
  semester: { id: string; name: string; isActive: boolean };
  scheduleSlots: Array<{
    id: string;
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    room: string;
    slotType: string;
  }>;
  instructorAssignments: Array<{
    id: string;
    instructorId: string;
    isPrimary: boolean;
    instructor: { id: string; user: { name: string; email: string } };
  }>;
  _count: { registrations: number };
}

interface SelectOption {
  id: string;
  label: string;
}

export function OfferingManager({
  offerings,
  courses,
  semesters,
  instructors,
}: {
  offerings: OfferingAdminItem[];
  courses: SelectOption[];
  semesters: SelectOption[];
  instructors: SelectOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [warnings, setWarnings] = useState<string[]>([]);

  // Create offering state
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [semesterId, setSemesterId] = useState(semesters[0]?.id ?? "");
  const [section, setSection] = useState("A");
  const [capacity, setCapacity] = useState("30");

  function handleResult(result: {
    ok: boolean;
    message?: string;
    error?: string;
    warnings?: string[];
  }) {
    if (!result.ok) {
      toast.error(result.error || "Action failed.");
      return;
    }
    toast.success(result.message || "Saved.");
    if (result.warnings && result.warnings.length > 0) {
      setWarnings(result.warnings);
      for (const w of result.warnings) {
        toast.warning(w);
      }
    } else {
      setWarnings([]);
    }
    router.refresh();
  }

  function handleCreateOffering(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const result = await createOfferingAction({
        courseId,
        semesterId,
        section,
        capacity: Number(capacity),
        isOpen: true,
      });
      handleResult(result);
    });
  }

  return (
    <div className="space-y-6">
      {warnings.length > 0 && (
        <div
          role="alert"
          className="space-y-1 rounded-md border border-amber-500/40 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <p className="font-semibold">Schedule clash warnings</p>
          <ul className="list-disc pl-5">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Create Offering */}
      <Card>
        <CardHeader>
          <CardTitle>Create Course Offering</CardTitle>
          <CardDescription>
            Create a section offering for a course and semester with initial
            seat capacity.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {courses.length === 0 || semesters.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add at least one course and one semester before creating an
              offering.
            </p>
          ) : (
            <form
              onSubmit={handleCreateOffering}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              <div className="space-y-1">
                <label
                  htmlFor="new-course"
                  className="text-xs font-medium text-foreground"
                >
                  Course
                </label>
                <select
                  id="new-course"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-semester"
                  className="text-xs font-medium text-foreground"
                >
                  Semester
                </label>
                <select
                  id="new-semester"
                  value={semesterId}
                  onChange={(e) => setSemesterId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-section"
                  className="text-xs font-medium text-foreground"
                >
                  Section
                </label>
                <Input
                  id="new-section"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="A"
                  required
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="new-capacity"
                  className="text-xs font-medium text-foreground"
                >
                  Capacity
                </label>
                <Input
                  id="new-capacity"
                  type="number"
                  min={1}
                  max={1000}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  required
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={isPending}>
                  Create Offering
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Offerings List */}
      <div className="space-y-4">
        {offerings.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No course offerings have been created yet.
            </CardContent>
          </Card>
        ) : (
          offerings.map((offering) => (
            <OfferingCard
              key={offering.id}
              offering={offering}
              instructors={instructors}
              onResult={handleResult}
            />
          ))
        )}
      </div>
    </div>
  );
}

function OfferingCard({
  offering,
  instructors,
  onResult,
}: {
  offering: OfferingAdminItem;
  instructors: SelectOption[];
  onResult: (result: {
    ok: boolean;
    message?: string;
    error?: string;
    warnings?: string[];
  }) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [capValue, setCapValue] = useState(String(offering.capacity));
  const [isOpen, setIsOpen] = useState(offering.isOpen);

  // Schedule slot form
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>("MONDAY");
  const [startTime, setStartTime] = useState("08:30");
  const [endTime, setEndTime] = useState("10:30");
  const [room, setRoom] = useState("");
  const [slotType, setSlotType] = useState<"LECTURE" | "LAB" | "TUTORIAL">(
    "LECTURE"
  );

  // Instructor assignment form
  const [selectedInstructorId, setSelectedInstructorId] = useState(
    instructors[0]?.id ?? ""
  );

  const registeredCount = Math.max(
    offering._count.registrations,
    offering.enrolledCount
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg">
              {offering.course.code} — {offering.course.title} (Section{" "}
              {offering.section})
            </CardTitle>
            <CardDescription>
              {offering.semester.name}
              {offering.semester.isActive ? " · Active" : ""} ·{" "}
              {offering.course.credits} credits · {registeredCount} /{" "}
              {offering.capacity} registered
            </CardDescription>
          </div>
          <span
            className={
              offering.isOpen
                ? "inline-flex rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                : "inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
            }
          >
            {offering.isOpen ? "Open" : "Closed"}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Capacity Update */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            startTransition(async () => {
              const result = await updateOfferingCapacityAction({
                offeringId: offering.id,
                capacity: Number(capValue),
                isOpen,
              });
              onResult(result);
            });
          }}
          className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-surface p-3"
        >
          <div className="w-28 space-y-1">
            <label
              htmlFor={`cap-${offering.id}`}
              className="text-xs font-medium"
            >
              Capacity (min {registeredCount})
            </label>
            <Input
              id={`cap-${offering.id}`}
              type="number"
              min={1}
              max={1000}
              value={capValue}
              onChange={(e) => setCapValue(e.target.value)}
            />
          </div>
          <label className="flex h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isOpen}
              onChange={(e) => setIsOpen(e.target.checked)}
            />
            Open for registration
          </label>
          <Button type="submit" size="sm" disabled={isPending}>
            Update Capacity
          </Button>
        </form>

        {/* Weekly Schedule Slots */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Weekly Schedule Slots
          </h3>
          {offering.scheduleSlots.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No schedule slots added yet.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {offering.scheduleSlots.map((slot) => (
                <li
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                >
                  <span>
                    <span className="font-medium">{slot.dayOfWeek}</span>{" "}
                    {slot.startTime}–{slot.endTime} · Room {slot.room} ·{" "}
                    {slot.slotType}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await removeScheduleSlotAction({
                          slotId: slot.id,
                        });
                        onResult(res);
                      })
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await addScheduleSlotAction({
                  offeringId: offering.id,
                  dayOfWeek,
                  startTime,
                  endTime,
                  room,
                  slotType,
                });
                onResult(res);
                if (res.ok) setRoom("");
              });
            }}
            className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6"
          >
            <select
              aria-label="Day of week"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <Input
              aria-label="Start time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
            <Input
              aria-label="End time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
            <Input
              aria-label="Room"
              placeholder="Room (e.g. B-201)"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              required
            />
            <select
              aria-label="Slot type"
              value={slotType}
              onChange={(e) =>
                setSlotType(e.target.value as "LECTURE" | "LAB" | "TUTORIAL")
              }
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              {SLOT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" disabled={isPending}>
              Add Slot
            </Button>
          </form>
        </div>

        {/* Assigned Instructors */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Assigned Instructors
          </h3>
          {offering.instructorAssignments.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No instructors assigned yet.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {offering.instructorAssignments.map((assignment) => (
                <li
                  key={assignment.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                >
                  <span>
                    <span className="font-medium">
                      {assignment.instructor.user.name}
                    </span>{" "}
                    ({assignment.instructor.user.email})
                    {assignment.isPrimary ? " · Primary" : ""}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await unassignInstructorAction({
                          offeringId: offering.id,
                          instructorId: assignment.instructorId,
                        });
                        onResult(res);
                      })
                    }
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {instructors.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await assignInstructorAction({
                    offeringId: offering.id,
                    instructorId: selectedInstructorId,
                    isPrimary: offering.instructorAssignments.length === 0,
                  });
                  onResult(res);
                });
              }}
              className="flex flex-wrap gap-2"
            >
              <select
                aria-label="Instructor"
                value={selectedInstructorId}
                onChange={(e) => setSelectedInstructorId(e.target.value)}
                className="h-9 min-w-[220px] flex-1 rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.label}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" disabled={isPending}>
                Assign Instructor
              </Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
