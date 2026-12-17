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
