# Architecture Overview

## Stack
- **Framework:** Next.js 16 (App Router, Turbopack, Cache Components)
- **Language:** TypeScript (strict mode)
- **UI:** React 19, Tailwind CSS v4, shadcn/ui (`radix-ui`), `sonner`, `lucide-react`
- **Auth:** Better Auth (email/password, `bcryptjs`, HTTP-only cookies, DB-backed sessions)
- **Database & ORM:** PostgreSQL + Prisma 7 (`@prisma/adapter-pg`, `pg`)
- **Validation:** Zod (shared client and server schemas)
- **PDF Generation:** `pdf-lib` (server-side grade reports and institutional reports)

## High-Level Diagram

```mermaid
flowchart LR
  Browser["Browser (Phone / Tablet / Desktop)"] --> Proxy["src/proxy.ts (cookie first filter)"]
  Proxy --> App["Next.js App Router (Server Components & Pages)"]
  Browser --> Actions["Server Actions (src/actions/*)"]
  Browser --> API["API Routes (src/app/api/*)"]
  App --> Perms["Permissions (src/lib/permissions.ts)"]
  Actions --> Perms
  API --> Perms
  Perms --> Services["Domain Services (src/lib/services/*)"]
  Services --> Prisma["Shared Prisma Client (src/lib/prisma.ts)"]
  Prisma --> PG["PostgreSQL"]
```

## Layer Responsibilities
- **`src/proxy.ts`:** Optimistic first-filter redirect for `/dashboard/:path*` when no session cookie is present.
- **`src/lib/permissions.ts`:** Authoritative server-side guards (`requireUser`, `requireRole`, `requirePageRole`, `requireOwnRecord`, `requireOwnStudentRecord`, `requireOwnOffering`, `requireOwnAdvisee`, `requireOwnDepartment`).
- **`src/actions/`:** Validated Server Actions that check permissions, invoke services, write audit logs (`logActivity`), and revalidate caches.
- **`src/lib/services/`:** Business rules separated from UI:
  - `registration-rules-core.ts` / `registration-rules.ts` (prerequisites, timetable clashes, holds, credit limits, seats)
  - `registration-service.ts` (transactional `SELECT ... FOR UPDATE` capacity lock & waitlist promotion)
  - `add-drop.ts` / `add-drop-approvals.ts` (two-level advisor → department head workflow)
  - `grades.ts` / `grade-workflow.ts` (draft → submitted → approved → published, plus `GradeChange`)
  - `gpa-core.ts` / `student-grades.ts` (weighted GPA & CGPA with repeat-course replacement)
  - `reports.ts` (statistics, filtered reports, redacted activity log viewer)
- **`src/lib/activity-log.ts`:** Immutable audit trail with recursive secret redaction (`password`, `token`, `secret`, `authorization`, `cookie`, `credential`).

## Concurrency & Data Integrity
- Course offering seat allocation uses a PostgreSQL row lock (`SELECT ... FROM "CourseOffering" WHERE id = ... FOR UPDATE`) inside `prisma.$transaction`.
- Add/drop approvals and pending registration reviews use atomic `updateMany` status claims inside transactions so concurrent reviewers cannot double-approve.
- Academic records use `onDelete: Restrict` rather than cascading deletes.
- A partial unique index enforces at most one active `Semester` at a time.
