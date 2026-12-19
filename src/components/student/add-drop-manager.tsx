"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { submitAddDropRequestAction } from "@/actions/add-drop";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AddDropStatus, AddDropType } from "@/generated/prisma/client";

export interface AddDropOption {
  id: string;
  label: string;
}

export interface StudentAddDropRow {
  id: string;
  type: AddDropType;
  status: AddDropStatus;
  reason: string;
  courseLabel: string;
  semesterName: string;
  submittedAtLabel: string;
}

function statusBadge(status: AddDropStatus): string {
  switch (status) {
    case "APPROVED":
      return "bg-success text-success-foreground";
    case "REJECTED":
      return "bg-destructive text-destructive-foreground";
    case "PENDING_ADVISOR":
    case "PENDING_HEAD":
      return "bg-accent text-accent-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function AddDropManager({
  isWindowOpen,
  addableOfferings,
  droppableOfferings,
  requests,
}: {
  isWindowOpen: boolean;
  addableOfferings: AddDropOption[];
  droppableOfferings: AddDropOption[];
  requests: StudentAddDropRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [type, setType] = useState<AddDropType>("ADD");
  const options = type === "ADD" ? addableOfferings : droppableOfferings;
  const [offeringId, setOfferingId] = useState(options[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  function handleTypeChange(nextType: AddDropType) {
    setType(nextType);
    const nextList = nextType === "ADD" ? addableOfferings : droppableOfferings;
    setOfferingId(nextList[0]?.id ?? "");
    setErrors([]);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors([]);
    startTransition(async () => {
      const res = await submitAddDropRequestAction({
        type,
        offeringId,
        reason,
      });
      if (!res.ok) {
        setErrors(res.errors);
        toast.error(res.errors[0] || "Could not submit request.");
        return;
      }
      toast.success(res.message);
      setReason("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Submit Add / Drop Request</CardTitle>
          <CardDescription>
            Requests are reviewed by your advisor and then your department head.
            Your registration does not change until both approve.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {errors.length > 0 && (
              <div
                role="alert"
                className="space-y-1 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <ul className="list-disc pl-5">
                  {errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="ad-type" className="text-xs font-medium">
                  Request Type
                </label>
                <select
                  id="ad-type"
                  value={type}
                  onChange={(e) =>
                    handleTypeChange(e.target.value as AddDropType)
                  }
                  disabled={!isWindowOpen || isPending}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="ADD">ADD a course offering</option>
                  <option value="DROP">DROP a registered course</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-offering" className="text-xs font-medium">
                  Course Offering
                </label>
                <select
                  id="ad-offering"
                  value={offeringId}
                  onChange={(e) => setOfferingId(e.target.value)}
                  disabled={!isWindowOpen || isPending || options.length === 0}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {options.length === 0 ? (
                    <option value="">
                      {type === "ADD"
                        ? "No open offerings available"
                        : "No registered courses to drop"}
                    </option>
                  ) : (
                    options.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ad-reason" className="text-xs font-medium">
                Reason
              </label>
              <textarea
                id="ad-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={!isWindowOpen || isPending}
                placeholder="Explain why you are requesting to add or drop this course…"
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
                required
              />
            </div>

            <Button
              type="submit"
              disabled={!isWindowOpen || isPending || options.length === 0}
            >
              {isPending ? "Submitting…" : "Submit Request"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My Add / Drop Requests</CardTitle>
          <CardDescription>
            Track the status of your submitted requests.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              You have not submitted any add/drop requests yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader className="bg-surface">
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Submitted (EAT)</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-medium">{req.type}</TableCell>
                      <TableCell>
                        <p className="font-medium">{req.courseLabel}</p>
                        <p className="text-xs text-muted-foreground">
                          {req.semesterName}
                        </p>
                      </TableCell>
                      <TableCell className="max-w-xs text-sm text-muted-foreground">
                        {req.reason}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {req.submittedAtLabel}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge(req.status)}`}
                        >
                          {req.status}
                        </span>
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
