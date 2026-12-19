# Registration & Seat Capacity Policy

This document records the concurrency and seat-holding rules implemented in **Step 6.3**.

## Do `PENDING` requests hold a seat?

**No.** Only `REGISTERED` enrollments hold a seat (`CourseOffering.enrolledCount`).

- When `RegistrationPolicy.requireAdvisorApproval` is **off** (default), confirming an eligible registration immediately creates a `REGISTERED` row and increments `enrolledCount`.
- When `RegistrationPolicy.requireAdvisorApproval` is **on**, confirming creates a `PENDING` row without reserving a seat. When the advisor later approves the request, the server re-checks seat capacity inside a database transaction:
  - If a seat is available, the registration becomes `REGISTERED` and `enrolledCount` increments by 1.
  - If the offering filled up while waiting, the student is placed on the waitlist (`WAITLISTED`) if waitlisting is enabled.

## Concurrency & Duplicate Prevention

1. **Row-level locking**: Registration confirmation locks each target `CourseOffering` row using PostgreSQL `SELECT ... FOR UPDATE` in deterministic sorted `offeringId` order inside a Prisma transaction. Two simultaneous requests for the last seat serialize: the first receives the last seat (`REGISTERED`) and the second is waitlisted (`WAITLISTED`) or rejected (`NO_SEATS`).
2. **Double-click safety**:
   - The UI disables the **Confirm Registration** button while the request is in flight.
   - The server checks for existing `PENDING` / `REGISTERED` / `WAITLISTED` rows inside the locked transaction.
   - PostgreSQL enforces `@@unique([studentId, offeringId])` on both `Registration` and `WaitlistEntry`.

## Waitlist Order & Promotion

- When an offering is full and `allowWaitlist` is enabled, students receive a `WaitlistEntry` with `status: WAITING` and monotonically increasing `position` (`max + 1`), plus a `Registration` with `status: WAITLISTED`.
- When a `REGISTERED` seat is freed, the server promotes the **first eligible `WAITING` student** (lowest `position`) inside the same locked transaction, verifying they still have an `ACTIVE` account and no active `AcademicHold`.
