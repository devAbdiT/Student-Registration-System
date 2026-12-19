"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { checkSelectionEligibilityAction } from "@/actions/registration-check";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AvailableOfferingSummary } from "@/lib/services/available-courses";
import type { EligibilityCheckResult } from "@/lib/services/registration-rules";

export function CourseSelectionChecker({
  offerings,
  maxCredits,
}: {
  offerings: AvailableOfferingSummary[];
  maxCredits: number | null;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [result, setResult] = useState<EligibilityCheckResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalSelectedCredits = offerings
    .filter((o) => selectedIds.includes(o.id))
    .reduce((sum, o) => sum + o.course.credits, 0);

  function toggleOffering(id: string) {
    setResult(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleCheck() {
    if (selectedIds.length === 0) {
      toast.error("Select at least one offering first.");
      return;
    }

    startTransition(async () => {
      const res = await checkSelectionEligibilityAction({
        offeringIds: selectedIds,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setResult(res.data);
      if (res.data.eligible) {
        toast.success("All registration rules passed.");
      } else {
        toast.error(`${res.data.failures.length} rule check(s) failed.`);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Selection summary */}
      <Card className="border-primary/20 bg-surface">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg">Selection Summary</CardTitle>
              <CardDescription>
                {selectedIds.length} offering
                {selectedIds.length === 1 ? "" : "s"} selected ·{" "}
                <span className="font-medium text-foreground">
                  {totalSelectedCredits} credit
                  {totalSelectedCredits === 1 ? "" : "s"}
                </span>
                {maxCredits !== null ? ` (max ${maxCredits})` : ""}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedIds.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedIds([]);
                    setResult(null);
                  }}
                >
                  Clear Selection
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                disabled={isPending || selectedIds.length === 0}
                onClick={handleCheck}
              >
                {isPending ? "Checking…" : "Check Eligibility"}
              </Button>
            </div>
          </div>
        </CardHeader>
        {result && (
          <CardContent>
            {result.eligible ? (
              <div
                role="status"
                className="rounded-md border border-success/30 bg-success/10 p-3 text-sm text-success"
              >
                <p className="font-semibold">
                  All registration rules passed ({result.projectedTotalCredits}{" "}
                  projected credit{result.projectedTotalCredits === 1 ? "" : "s"}
                  ).
                </p>
                <p className="mt-1 text-xs">
                  Submitting and confirming registration is enabled in Step 6.3.
                </p>
              </div>
            ) : (
              <div
                role="alert"
                className="space-y-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <p className="font-semibold">
                  Eligibility check found {result.failures.length} issue
                  {result.failures.length === 1 ? "" : "s"} (projected credits:{" "}
                  {result.projectedTotalCredits}
                  {result.maxCredits !== null ? ` / ${result.maxCredits}` : ""})
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  {result.failures.map((f, idx) => (
                    <li key={`${f.code}-${f.offeringId ?? idx}`}>{f.message}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        )}
      </Card>

      {/* Offerings Grid with Selection Toggle */}
      <div className="grid gap-4 md:grid-cols-2">
        {offerings.map((offering) => {
          const isSelected = selectedIds.includes(offering.id);
          return (
            <Card
              key={offering.id}
              className={
                isSelected
                  ? "flex flex-col border-accent ring-1 ring-accent"
                  : "flex flex-col"
              }
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">
                      {offering.course.code} — {offering.course.title}
                    </CardTitle>
                    <CardDescription>
                      Section {offering.section} · {offering.course.credits}{" "}
                      credits
                    </CardDescription>
                  </div>
                  <span
                    className={
                      offering.seatsLeft === 0
                        ? "shrink-0 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-medium text-destructive-foreground"
                        : offering.seatsLeft <= 3
                          ? "shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                          : "shrink-0 rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                    }
                  >
                    {offering.seatsLeft} seat
                    {offering.seatsLeft === 1 ? "" : "s"} left
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-sm">
                <p>
                  <span className="font-medium text-foreground">
                    Prerequisites:
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {offering.course.prerequisites.length > 0
                      ? offering.course.prerequisites
                          .map((p) => p.code)
                          .join(", ")
                      : "None"}
                  </span>
                </p>
                <p>
                  <span className="font-medium text-foreground">
                    Instructor:
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {offering.instructors.length > 0
                      ? offering.instructors.map((i) => i.name).join(", ")
                      : "TBA"}
                  </span>
                </p>
                <p>
                  <span className="font-medium text-foreground">Schedule:</span>{" "}
                  <span className="text-muted-foreground">
                    {offering.scheduleSlots.length > 0
                      ? offering.scheduleSlots
                          .map(
                            (s) =>
                              `${s.dayOfWeek.slice(0, 3)} ${s.startTime}-${s.endTime} (${s.room})`
                          )
                          .join(" · ")
                      : "TBA"}
                  </span>
                </p>
              </CardContent>
              <CardFooter className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={isSelected ? "default" : "secondary"}
                  onClick={() => toggleOffering(offering.id)}
                >
                  {isSelected ? "Selected" : "Select"}
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/dashboard/student/courses/${offering.id}`}>
                    View Details
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
