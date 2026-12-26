"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  runSemesterRolloverAction,
  upsertSystemSettingAction,
} from "@/actions/admin-tools";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { RolloverPlan } from "@/lib/services/admin-tools-core";

interface Props {
  semesters: Array<{ id: string; name: string; isActive: boolean }>;
  initialBanner: string;
}

export function SettingsRolloverManager({ semesters, initialBanner }: Props) {
  const [isPending, startTransition] = useTransition();
  const [banner, setBanner] = useState(initialBanner);
  const activeSem = semesters.find((s) => s.isActive);
  const [fromId, setFromId] = useState(activeSem?.id ?? semesters[0]?.id ?? "");
  const [toId, setToId] = useState(
    semesters.find((s) => !s.isActive)?.id ?? semesters[0]?.id ?? ""
  );
  const [plan, setPlan] = useState<RolloverPlan | null>(null);

  function saveBanner(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertSystemSettingAction({
        key: "maintenance_banner",
        value: banner,
        description: "Optional site-wide maintenance message",
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message);
    });
  }

  function runRollover(dryRun: boolean) {
    startTransition(async () => {
      const res = await runSemesterRolloverAction({
        fromSemesterId: fromId,
        toSemesterId: toId,
        dryRun,
      });
      if (!res.ok) return void toast.error(res.error);
      setPlan(res.plan);
      toast.success(
        dryRun
          ? "Dry run complete — NO records were changed."
          : "Semester rollover executed."
      );
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Maintenance Banner</CardTitle>
          <CardDescription>
            Display a site-wide notice during planned maintenance. Leave empty to hide.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveBanner} className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={banner}
              onChange={(e) => setBanner(e.target.value)}
              placeholder="e.g. Scheduled maintenance Sunday 02:00–04:00 EAT"
            />
            <Button type="submit" disabled={isPending}>Save Banner</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Semester Rollover Wizard</CardTitle>
          <CardDescription>
            Always run a dry-run preview first. Dry runs never modify academic records or active semesters.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">Closing Semester</label>
              <select value={fromId} onChange={(e) => setFromId(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm">
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.isActive ? "(Active)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Opening Semester</label>
              <select value={toId} onChange={(e) => setToId(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm">
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.isActive ? "(Active)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => runRollover(true)}>
              Run Dry-Run Preview
            </Button>
            <Button
              type="button"
              disabled={isPending || !plan?.canExecute}
              onClick={() => runRollover(false)}
            >
              Execute Rollover
            </Button>
          </div>

          {plan && (
            <div className="rounded-lg border bg-muted/40 p-4 text-sm space-y-1">
              <p>Unpublished grade sheets: <strong>{plan.unpublishedGradeSheets}</strong></p>
              <p>Active students ready for promotion: <strong>{plan.promotedStudents}</strong></p>
              <p>Active holds to carry over: <strong>{plan.carriedOverHolds}</strong></p>
              {plan.warnings.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-destructive">
                  {plan.warnings.map((w) => <li key={w}>{w}</li>)}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
