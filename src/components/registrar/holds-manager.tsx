"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { placeHoldAction, releaseHoldAction } from "@/actions/records-holds";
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
import { HOLD_TYPES } from "@/lib/validations/records-holds";
import type { HoldType } from "@/generated/prisma/client";

export interface HoldRow {
  id: string;
  studentLabel: string;
  type: HoldType;
  reason: string;
  isBlocking: boolean;
  isActive: boolean;
  placedByName: string;
  placedAtLabel: string;
  liftedByName: string | null;
  liftedAtLabel: string | null;
}

export function HoldsManager({
  students,
  holds,
}: {
  students: Array<{ id: string; label: string }>;
  holds: HoldRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [type, setType] = useState<HoldType>("FINANCIAL");
  const [reason, setReason] = useState("");
  const [isBlocking, setIsBlocking] = useState(true);

  function handlePlace(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await placeHoldAction({
        studentId,
        type,
        reason,
        isBlocking,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setReason("");
      router.refresh();
    });
  }

  function handleRelease(holdId: string) {
    startTransition(async () => {
      const res = await releaseHoldAction({ holdId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Place Academic Hold</CardTitle>
          <CardDescription>
            Blocking holds prevent registration and waitlist promotion until
            released. Non-blocking holds are advisory only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {students.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No student profiles available.
            </p>
          ) : (
            <form onSubmit={handlePlace} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1">
                  <label htmlFor="hold-student" className="text-xs font-medium">
                    Student
                  </label>
                  <select
                    id="hold-student"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="hold-type" className="text-xs font-medium">
                    Hold Type
                  </label>
                  <select
                    id="hold-type"
                    value={type}
                    onChange={(e) => setType(e.target.value as HoldType)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                  >
                    {HOLD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="hold-reason" className="text-xs font-medium">
                    Reason
                  </label>
                  <Input
                    id="hold-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason for placing hold…"
                    required
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={isBlocking}
                  onChange={(e) => setIsBlocking(e.target.checked)}
                />
                Blocking hold (prevents course registration)
              </label>

              <Button type="submit" disabled={isPending}>
                Place Hold
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Academic Holds History</CardTitle>
          <CardDescription>
            Shows active and released holds with placed-by and released dates.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {holds.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No academic holds recorded.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader className="bg-surface">
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Type &amp; Reason</TableHead>
                    <TableHead>Blocking</TableHead>
                    <TableHead>Placed By</TableHead>
                    <TableHead>Released</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {holds.map((h) => (
                    <TableRow key={h.id}>
                      <TableCell className="font-medium">
                        {h.studentLabel}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-semibold">{h.type}</p>
                        <p className="text-xs text-muted-foreground">
                          {h.reason}
                        </p>
                      </TableCell>
                      <TableCell>
                        <span
                          className={
                            h.isBlocking
                              ? "rounded-full bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground"
                              : "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
                          }
                        >
                          {h.isBlocking ? "Blocking" : "Advisory"}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">
                        <p>{h.placedByName}</p>
                        <p className="text-muted-foreground">
                          {h.placedAtLabel} EAT
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {h.isActive ? (
                          <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-foreground">
                            Active
                          </span>
                        ) : (
                          <>
                            <p>{h.liftedByName ?? "—"}</p>
                            <p className="text-muted-foreground">
                              {h.liftedAtLabel} EAT
                            </p>
                          </>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {h.isActive ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleRelease(h.id)}
                          >
                            Release Hold
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Released
                          </span>
                        )}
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
