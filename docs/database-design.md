# Database Design

This document describes the PostgreSQL schema for the **JIT Student Registration System**, managed with Prisma.

## Phase 2.1: Accounts & Organization

### Key Integrity Rules

1. **Unique Identity**: `User.email` and `User.institutionalId` are both unique at the database level.
2. **Role & Account Lifecycle**: Every `User` has a `UserRole` (`STUDENT`, `INSTRUCTOR`, `REGISTRAR`, `ADMIN`) and a `UserStatus` (`PENDING`, `ACTIVE`, `DEACTIVATED`).
3. **Single Active Semester**: Enforced via a PostgreSQL partial unique index in the migration:
   ```sql
   CREATE UNIQUE INDEX "Semester_single_active_idx" ON "Semester" ("isActive") WHERE "isActive" = true;
   ```
4. **Better Auth Compatibility**: `User`, `Session`, `Account`, and `Verification` follow Better Auth's relational schema with cascading deletes on `Session` and `Account`.

### Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Session : "has"
    User ||--o{ Account : "has"
    User ||--o| StudentProfile : "has"
    User ||--o| InstructorProfile : "has"
    User ||--o| StaffProfile : "has"

    Department ||--o{ StudentProfile : "enrolls"
    Department ||--o{ InstructorProfile : "employs"
    Department ||--o{ StaffProfile : "assigns"
    Department ||--o{ AdvisorAssignment : "scopes"
    Department ||--o{ DepartmentHeadAssignment : "led_by"

    AcademicYear ||--o{ Semester : "contains"

    InstructorProfile ||--o{ AdvisorAssignment : "advises"
    StudentProfile ||--o{ AdvisorAssignment : "advised_by"
    InstructorProfile ||--o{ DepartmentHeadAssignment : "heads"

    User {
        string id PK
        string name
        string email UK
        boolean emailVerified
        string institutionalId UK
        UserRole role
        UserStatus status
    }

    Session {
        string id PK
        string token UK
        string userId FK
        datetime expiresAt
    }

    Account {
        string id PK
        string userId FK
        string providerId
        string accountId
        string password
    }

    Verification {
        string id PK
        string identifier
        string value
        datetime expiresAt
    }

    Department {
        string id PK
        string code UK
        string name UK
    }

    AcademicYear {
        string id PK
        string label UK
        datetime startDate
        datetime endDate
    }

    Semester {
        string id PK
        string academicYearId FK
        SemesterTerm term
        string name
        boolean isActive
    }

    StudentProfile {
        string id PK
        string userId FK
        string departmentId FK
        int admissionYear
        int yearLevel
    }

    InstructorProfile {
        string id PK
        string userId FK
        string departmentId FK
        string academicRank
    }

    StaffProfile {
        string id PK
        string userId FK
        string departmentId FK
        string jobTitle
    }

    AdvisorAssignment {
        string id PK
        string instructorId FK
        string studentId FK
        string departmentId FK
        boolean isActive
    }

    DepartmentHeadAssignment {
        string id PK
        string departmentId FK
        string instructorId FK
        boolean isActive
    }
```

---

## Phase 2.2: Courses, Registration & Grades

### Key Integrity Rules

1. **Course vs. CourseOffering**:
   - A **`Course`** is the permanent catalog definition (e.g., `CS101 — Introduction to Computing`, `3 credits`, prerequisites).
   - A **`CourseOffering`** is a scheduled instance of that course in a specific `Semester` and `section` (e.g., `CS101`, `Semester 1 (2026/2027)`, `Section A`, `capacity = 50`).
   - Students register for a `CourseOffering`, never directly for a `Course`.
2. **No Duplicate Registrations or Grades**:
   - `Registration` has `@@unique([studentId, offeringId])`.
   - `Grade` has `registrationId @unique` (one grade per registration).
   - `CourseOffering` has `@@unique([courseId, semesterId, section])`.
3. **No Cascade Deletes on Academic Records**:
   - All foreign keys on `Course`, `CoursePrerequisite`, `CourseOffering`, `ScheduleSlot`, `InstructorAssignment`, `Registration`, `WaitlistEntry`, `GradeSheet`, `Grade`, `GradeChange`, `GradingScale`, and `GradeBand` use `ON DELETE RESTRICT`. A course with offerings, registrations, or grades cannot be deleted.

### Entity-Relationship Diagram (Courses, Registration & Grades)

```mermaid
erDiagram
    Department ||--o{ Course : "owns"
    Course ||--o{ CoursePrerequisite : "requires"
    Course ||--o{ CoursePrerequisite : "prerequisite_for"
    Course ||--o{ CourseOffering : "offered_as"
    Semester ||--o{ CourseOffering : "schedules"
    Semester ||--o{ Registration : "tracks"

    CourseOffering ||--o{ ScheduleSlot : "meets_at"
    CourseOffering ||--o{ InstructorAssignment : "taught_by"
    InstructorProfile ||--o{ InstructorAssignment : "teaches"

    CourseOffering ||--o{ Registration : "enrolls"
    StudentProfile ||--o{ Registration : "registers"
    CourseOffering ||--o{ WaitlistEntry : "queues"
    StudentProfile ||--o{ WaitlistEntry : "waitlisted"

    CourseOffering ||--o| GradeSheet : "has"
    InstructorProfile ||--o{ GradeSheet : "submits"
    GradeSheet ||--o{ Grade : "contains"
    Registration ||--o| Grade : "receives"
    Grade ||--o{ GradeChange : "audited_by"

    GradingScale ||--o{ GradeBand : "defines"

    Course {
        string id PK
        string code UK
        string title
        int credits
        string departmentId FK
    }

    CourseOffering {
        string id PK
        string courseId FK
        string semesterId FK
        string section
        int capacity
        int enrolledCount
    }

    Registration {
        string id PK
        string studentId FK
        string offeringId FK
        string semesterId FK
        RegistrationStatus status
    }

    GradeSheet {
        string id PK
        string offeringId FK
        GradeSheetStatus status
    }

    Grade {
        string id PK
        string registrationId FK
        string gradeSheetId FK
        float numericScore
        string letterGrade
        boolean isPublished
    }
```

---

## Phase 2.3: Add/Drop, Holds, Communication & System

### Key Integrity Rules

1. **Two-Stage Add/Drop Approvals**: `Approval` has `@@unique([addDropRequestId, stage])` so each `AddDropRequest` can have at most one `ADVISOR` decision and one `DEPARTMENT_HEAD` decision.
2. **One Policy per Semester**: `RegistrationPolicy.semesterId` is `@unique`.
3. **Immutable Audit Trail**: `ActivityLog` records are append-only (no `updatedAt` column) and use `ON DELETE RESTRICT` on `actorId`.
4. **Non-Production Seed**: `prisma/seed.ts` refuses to run when `NODE_ENV === "production"` and uses deterministic `upsert` operations so running `npm run db:seed` multiple times creates zero duplicates.

### Entity-Relationship Diagram (Add/Drop, Communication & System)

```mermaid
erDiagram
    StudentProfile ||--o{ AddDropRequest : "submits"
    Semester ||--o{ AddDropRequest : "scopes"
    CourseOffering ||--o{ AddDropRequest : "targets"
    AddDropRequest ||--o{ Approval : "reviewed_by"
    User ||--o{ Approval : "decides"

    StudentProfile ||--o{ AcademicHold : "restricted_by"
    User ||--o{ AcademicHold : "places_or_lifts"

    Semester ||--o| RegistrationPolicy : "governed_by"
    Semester ||--o{ CalendarEvent : "schedules"
    User ||--o{ CalendarEvent : "creates"

    User ||--o{ Announcement : "authors"
    User ||--o{ Feedback : "submits"
    Feedback ||--o{ FeedbackResponse : "receives"
    User ||--o{ FeedbackResponse : "writes"

    User ||--o{ Notification : "receives"
    User ||--o{ ActivityLog : "performs"
```
