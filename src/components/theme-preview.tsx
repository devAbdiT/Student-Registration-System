"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const sampleCourses = [
  { code: "CS101", title: "Introduction to Computing", credits: 3, status: "Open" },
  { code: "MATH201", title: "Linear Algebra", credits: 4, status: "Open" },
  { code: "SE302", title: "Software Engineering", credits: 3, status: "Full" },
];

export function ThemePreview() {
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const filtered = sampleCourses.filter(
    (c) =>
      c.code.toLowerCase().includes(query.toLowerCase()) ||
      c.title.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Theme Tokens</CardTitle>
            <CardDescription>
              High-contrast palette on white and light gray surfaces.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 text-xs font-medium">
            <div className="rounded-md bg-primary p-2.5 text-primary-foreground">
              Primary (Navy)
            </div>
            <div className="rounded-md bg-accent p-2.5 text-accent-foreground">
              Accent
            </div>
            <div className="rounded-md border border-border bg-surface p-2.5 text-surface-foreground">
              Surface (Gray)
            </div>
            <div className="rounded-md bg-success p-2.5 text-success-foreground">
              Success
            </div>
            <div className="col-span-2 rounded-md bg-destructive p-2.5 text-destructive-foreground">
              Error / Destructive
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Controls &amp; Toast</CardTitle>
            <CardDescription>
              Keyboard-accessible buttons, inputs, and notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              aria-label="Filter sample courses"
              placeholder="Filter courses (e.g. CS101)…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => toast.success("Registration action confirmed.")}
              >
                Success Toast
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => toast.error("Sample validation error.")}
              >
                Error Toast
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="sm:col-span-2 lg:col-span-1">
          <CardHeader>
            <CardTitle>Dialog</CardTitle>
            <CardDescription>
              Modal confirmation with focus management.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">Open Sample Dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Confirm Action</DialogTitle>
                  <DialogDescription>
                    This dialog verifies modal styling, focus trapping, and
                    readable contrast.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setDialogOpen(false);
                      toast.success("Confirmed.");
                    }}
                  >
                    Confirm
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Responsive Table</CardTitle>
          <CardDescription>
            Scrolls cleanly on narrow screens while preserving readability.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border border-border">
            <Table>
              <TableHeader className="bg-surface">
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Course Title</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((course) => (
                  <TableRow key={course.code}>
                    <TableCell className="font-medium">{course.code}</TableCell>
                    <TableCell>{course.title}</TableCell>
                    <TableCell>{course.credits}</TableCell>
                    <TableCell>
                      <span
                        className={
                          course.status === "Open"
                            ? "inline-flex rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                            : "inline-flex rounded-full bg-destructive px-2.5 py-0.5 text-xs font-medium text-destructive-foreground"
                        }
                      >
                        {course.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-6 text-center text-muted-foreground"
                    >
                      No courses match &ldquo;{query}&rdquo;.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
