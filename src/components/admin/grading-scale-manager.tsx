"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  deleteGradeBandAction,
  upsertGradeBandAction,
} from "@/actions/grades";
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

export interface GradingScaleView {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isActive: boolean;
  bands: Array<{
    id: string;
    letter: string;
    minScore: number;
    maxScore: number;
    gradePoints: number;
    isPassing: boolean;
  }>;
}

export function GradingScaleManager({
  scales,
}: {
  scales: GradingScaleView[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [scaleId, setScaleId] = useState(scales[0]?.id ?? "");
  const [letter, setLetter] = useState("");
  const [minScore, setMinScore] = useState("85");
  const [maxScore, setMaxScore] = useState("100");
  const [gradePoints, setGradePoints] = useState("4.0");
  const [isPassing, setIsPassing] = useState(true);

  const selectedScale = scales.find((s) => s.id === scaleId) ?? scales[0];

  function handleSaveBand(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedScale) return;

    startTransition(async () => {
      const res = await upsertGradeBandAction({
        gradingScaleId: selectedScale.id,
        letter,
        minScore: Number(minScore),
        maxScore: Number(maxScore),
        gradePoints: Number(gradePoints),
        isPassing,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setLetter("");
      router.refresh();
    });
  }

  function handleDelete(bandId: string) {
    startTransition(async () => {
      const res = await deleteGradeBandAction({ bandId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  if (!selectedScale) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No grading scales are seeded yet. Run <code>npm run db:seed</code> to
          create the default demo scale.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div
        role="note"
        className="rounded-md border border-amber-500/40 bg-amber-50 p-4 text-sm text-amber-950"
      >
        <p className="font-semibold">Demo Values</p>
        <p className="mt-1">
          The grading scale letters, score ranges, and grade points below are
          demo values for development and testing. Replace them with official
          institutional policy before production use.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{selectedScale.name}</CardTitle>
          <CardDescription>
            {selectedScale.description ?? "Configure grade bands for this scale."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {scales.length > 1 && (
            <select
              aria-label="Select grading scale"
              value={selectedScale.id}
              onChange={(e) => setScaleId(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
            >
              {scales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.isDefault ? " (Default)" : ""}
                </option>
              ))}
            </select>
          )}

          <div className="overflow-x-auto rounded-md border border-border">
            <Table>
              <TableHeader className="bg-surface">
                <TableRow>
                  <TableHead>Letter</TableHead>
                  <TableHead>Score Range</TableHead>
                  <TableHead>Grade Points</TableHead>
                  <TableHead>Pass / Fail</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedScale.bands.map((band) => (
                  <TableRow key={band.id}>
                    <TableCell className="font-semibold">
                      {band.letter}
                    </TableCell>
                    <TableCell>
                      {band.minScore} – {band.maxScore}
                    </TableCell>
                    <TableCell>{band.gradePoints.toFixed(2)}</TableCell>
                    <TableCell>
                      <span
                        className={
                          band.isPassing
                            ? "rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                            : "rounded-full bg-destructive px-2.5 py-0.5 text-xs font-medium text-destructive-foreground"
                        }
                      >
                        {band.isPassing ? "PASS" : "FAIL"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={isPending}
                        onClick={() => handleDelete(band.id)}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <form
            onSubmit={handleSaveBand}
            className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div className="space-y-1">
              <label htmlFor="band-letter" className="text-xs font-medium">
                Letter
              </label>
              <Input
                id="band-letter"
                value={letter}
                onChange={(e) => setLetter(e.target.value)}
                placeholder="A+"
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="band-min" className="text-xs font-medium">
                Min Score
              </label>
              <Input
                id="band-min"
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={minScore}
                onChange={(e) => setMinScore(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="band-max" className="text-xs font-medium">
                Max Score
              </label>
              <Input
                id="band-max"
                type="number"
                step="0.01"
                min={0}
                max={100}
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="band-points" className="text-xs font-medium">
                Points (0–4)
              </label>
              <Input
                id="band-points"
                type="number"
                step="0.01"
                min={0}
                max={4}
                value={gradePoints}
                onChange={(e) => setGradePoints(e.target.value)}
                required
              />
            </div>
            <label className="flex h-9 items-center gap-2 self-end text-sm">
              <input
                type="checkbox"
                checked={isPassing}
                onChange={(e) => setIsPassing(e.target.checked)}
              />
              Passing grade
            </label>
            <div className="flex items-end">
              <Button type="submit" size="sm" className="w-full" disabled={isPending}>
                Save Band
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
