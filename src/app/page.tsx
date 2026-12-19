import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { DashboardAnnouncements } from "@/components/shared/dashboard-announcements";
import {
  BookOpenCheckIcon,
  CalendarClockIcon,
  ClipboardCheckIcon,
  FileBarChart2Icon,
  ShieldCheckIcon,
  UsersIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "JIT Student Registration System",
  description:
    "Manage course registration, prerequisites, schedules, add/drop approvals, and published academic grades in one secure portal.",
};

const SYSTEM_FEATURES = [
  {
    icon: BookOpenCheckIcon,
    title: "Course Registration & Eligibility",
    description:
      "Browse semester offerings and register online with automatic checks for registration dates, academic holds, prerequisites, schedule clashes, and credit limits.",
  },
  {
    icon: UsersIcon,
    title: "Capacity & Waitlist Management",
    description:
      "Course offering capacities are enforced transactionally so two requests for the last seat yield one enrollment. Eligible students can join the waitlist when an offering is full.",
  },
  {
    icon: ClipboardCheckIcon,
    title: "Two-Stage Add/Drop Approvals",
    description:
      "Submit and track add/drop requests with in-app notifications. Requests route sequentially through advisor review and department head approval, re-checking rules before final update.",
  },
  {
    icon: CalendarClockIcon,
    title: "Academic Calendar & Policies",
    description:
      "Administrators and registrars manage academic years, the active semester, registration policies, credit limits, and official registration and add/drop windows.",
  },
  {
    icon: FileBarChart2Icon,
    title: "Grades, GPA & Academic Reports",
    description:
      "Assigned instructors enter draft grades on their course rosters. Department heads approve and publish grade sheets, keeping unpublished grades hidden until release.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Role-Based Access & Audit Trail",
    description:
      "Dedicated dashboards for students, instructors, registrars, and administrators with server-verified permissions, account activation, and immutable activity logs.",
  },
];

export default function HomePage() {
  return (
    <div className="bg-background">
      {/* Hero */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-2xl space-y-4">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              JIT Student Registration System
            </h1>
            <p className="text-base leading-relaxed text-primary-foreground/85 sm:text-lg">
              A unified academic portal for semester course registration,
              schedule validation, add/drop approvals, and published grade
              records.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              asChild
              size="lg"
              className="bg-white text-primary hover:bg-white/90 focus-visible:outline-white"
            >
              <Link href="/login">Login</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/40 bg-transparent text-primary-foreground hover:bg-white/10 hover:text-primary-foreground focus-visible:outline-white"
            >
              <Link href="/register">Register</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Introduction */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Built for the entire academic workflow
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              The registration system brings students, instructors, advisors,
              department heads, registrars, and administrators onto a single
              platform. Every action—from checking course prerequisites to
              approving grade sheets—follows clear institutional rules enforced
              on the server.
            </p>
          </div>
          <Suspense fallback={null}>
            <DashboardAnnouncements role={null} />
          </Suspense>
        </div>
      </section>

      {/* Features */}
      <section
        id="features"
        className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8"
      >
        <div className="mb-8 space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            System Features
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            Core capabilities provided by the registration platform.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SYSTEM_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title} className="h-full border-border bg-card">
                <CardHeader className="space-y-3">
                  <div className="inline-flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-lg">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-4 py-12 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              Ready to get started?
            </h2>
            <p className="text-sm text-muted-foreground">
              Sign in with your institutional account or register a new profile.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/register">Register</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
