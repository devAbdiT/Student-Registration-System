"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  updateInstructorRecordAction,
  updateStudentRecordAction,
} from "@/actions/records-holds";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface DeptOption {
  id: string;
  label: string;
}

export interface StudentRecordRow {
  id: string;
  name: string;
  email: string;
  institutionalId: string;
  departmentId: string;
  admissionYear: number;
  yearLevel: number;
  programType: string;
}

export interface InstructorRecordRow {
  id: string;
  name: string;
  email: string;
  institutionalId: string;
  departmentId: string;
  academicRank: string;
  officeLocation: string;
}

function StudentRowForm({
  row,
  departments,
}: {
  row: StudentRecordRow;
  departments: DeptOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [departmentId, setDepartmentId] = useState(row.departmentId);
  const [admissionYear, setAdmissionYear] = useState(String(row.admissionYear));
  const [yearLevel, setYearLevel] = useState(String(row.yearLevel));
  const [programType, setProgramType] = useState(row.programType);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await updateStudentRecordAction({
            studentProfileId: row.id,
            departmentId,
            admissionYear: Number(admissionYear),
            yearLevel: Number(yearLevel),
            programType,
          });
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          toast.success(res.message);
          router.refresh();
        });
      }}
      className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2 lg:grid-cols-6"
    >
      <div className="sm:col-span-2 lg:col-span-2">
        <p className="text-sm font-semibold text-foreground">{row.name}</p>
        <p className="text-xs text-muted-foreground">
          {row.institutionalId} · {row.email}
        </p>
      </div>
      <select
        aria-label={`Department for ${row.name}`}
        value={departmentId}
        onChange={(e) => setDepartmentId(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
      >
        {departments.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label}
          </option>
        ))}
      </select>
      <Input
        type="number"
        aria-label={`Admission year for ${row.name}`}
        value={admissionYear}
        onChange={(e) => setAdmissionYear(e.target.value)}
        min={1990}
        max={2100}
      />
      <div className="flex gap-2">
        <Input
          type="number"
          aria-label={`Year level for ${row.name}`}
          value={yearLevel}
          onChange={(e) => setYearLevel(e.target.value)}
          min={1}
          max={7}
          className="w-20"
        />
        <Input
          aria-label={`Program type for ${row.name}`}
          value={programType}
          onChange={(e) => setProgramType(e.target.value)}
        />
      </div>
      <Button type="submit" size="sm" disabled={isPending}>
        Save
      </Button>
    </form>
  );
}

function InstructorRowForm({
  row,
  departments,
}: {
  row: InstructorRecordRow;
  departments: DeptOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [departmentId, setDepartmentId] = useState(row.departmentId);
  const [academicRank, setAcademicRank] = useState(row.academicRank);
  const [officeLocation, setOfficeLocation] = useState(row.officeLocation);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await updateInstructorRecordAction({
            instructorProfileId: row.id,
            departmentId,
            academicRank,
            officeLocation,
          });
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          toast.success(res.message);
          router.refresh();
        });
      }}
      className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2 lg:grid-cols-6"
    >
      <div className="sm:col-span-2 lg:col-span-2">
        <p className="text-sm font-semibold text-foreground">{row.name}</p>
        <p className="text-xs text-muted-foreground">
          {row.institutionalId} · {row.email}
        </p>
      </div>
      <select
        aria-label={`Department for ${row.name}`}
        value={departmentId}
        onChange={(e) => setDepartmentId(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
      >
        {departments.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label}
          </option>
        ))}
      </select>
      <Input
        placeholder="Academic rank"
        value={academicRank}
        onChange={(e) => setAcademicRank(e.target.value)}
      />
      <Input
        placeholder="Office location"
        value={officeLocation}
        onChange={(e) => setOfficeLocation(e.target.value)}
      />
      <Button type="submit" size="sm" disabled={isPending}>
        Save
      </Button>
    </form>
  );
}

export function RecordsManager({
  departments,
  students,
  instructors,
}: {
  departments: DeptOption[];
  students: StudentRecordRow[];
  instructors: InstructorRecordRow[];
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Student Records</CardTitle>
          <CardDescription>
            Admin-only: update department, admission year, year level, and
            program type. Every change is logged.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {students.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No student records found.
            </p>
          ) : (
            students.map((s) => (
              <StudentRowForm key={s.id} row={s} departments={departments} />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Instructor Records</CardTitle>
          <CardDescription>
            Admin-only: update department, academic rank, and office location.
            Every change is logged.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {instructors.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No instructor records found.
            </p>
          ) : (
            instructors.map((i) => (
              <InstructorRowForm key={i.id} row={i} departments={departments} />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
