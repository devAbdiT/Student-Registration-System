# JIT Student Registration System — One-Department Pilot Plan

> **Status:** Draft for Registrar, Department Head, and IT Lead approval.  
> **Scope:** One academic department at Jimma Institute of Technology (JIT) for **one full semester**.

## 1. Plain-Language Overview

Think of a pilot like a dress rehearsal with one classroom before opening the whole theater. Running one department through a full semester (from course setup to grade publication) lets us spot confusing screens, missing university rules, and peak-hour slowdowns while keeping the rest of JIT safely on the current process.

## 2. Pilot Scope

| Item | Plan |
| --- | --- |
| **Target Unit** | 1 selected JIT department (to be confirmed by the Registrar & Academic VP) |
| **Duration** | 1 academic semester (approx. 16–20 weeks, including registration, add/drop, exams, and final grades) |
| **User Groups** | All students in the pilot department, assigned instructors, department head, advisors, and assigned registrar staff |
| **Hosting** | Staging (dry run) → Production on Vercel + managed Neon PostgreSQL |
| **Fallback** | Existing spreadsheet/manual registrar process kept in parallel during Week 1–2 of registration |

## 3. Rollout Waves

1. **Wave 0 — Pre-Launch Readiness (2 weeks before registration):**
   - Complete the Go/No-Go checklist (`docs/go-no-go-checklist.md`).
   - Confirm JIT official academic rules with the Registrar (see `docs/assumptions.md`).
   - Import pilot department users, courses, curricula, and offerings via CSV bulk import.
   - Train registrar staff, department head, advisors, and instructors using `docs/manuals/*`.
2. **Wave 1 — Read-Only Preview (1 week before registration):**
   - Students log in, verify their profile, activate 2FA (required for staff/admin), check holds, and view available courses and timetables.
3. **Wave 2 — Live Registration & Add/Drop (Weeks 1–3 of semester):**
   - Open staggered registration windows (e.g., by year level).
   - Monitor Vercel logs, Neon metrics, `/api/health/ready`, and support tickets daily.
4. **Wave 3 — Mid-Semester Operations (Weeks 4–14):**
   - Use announcements, exam scheduling, admission slips, and assessment score entry.
5. **Wave 4 — Final Grades, Transcripts & Retrospective (Weeks 15–20):**
   - Submit, approve, and publish grades; run degree audit and academic standing review.
   - Issue pilot transcripts (QR verification) and collect final survey data.

## 4. Success Measures (KPIs)

| Metric | Target | How Measured |
| --- | --- | --- |
| **Registration completion** | >= 95% of eligible pilot students register online without staff override | Database query + Registrar sign-off |
| **Duplicate or over-capacity enrollments** | 0 | Automated SQL check against offering capacity & unique student-offering pairs |
| **Availability during registration window** | >= 99.5% uptime | Uptime checks on `/api/health/ready` |
| **Response time (p95)** | <= 500 ms for course list; <= 1,000 ms for registration submit | Vercel Observability / Neon query metrics |
| **Critical/High security incidents** | 0 | Activity logs, error tracking, security review |
| **Backup & restore drill** | 1 full encrypted restore completed within 4 hours | Timed drill logged per `docs/runbooks/restore.md` |
| **Support resolution time** | L1 triage <= 2 business hours; L2 <= 1 business day | `/dashboard/feedback` timestamps |
| **User satisfaction** | >= 80% of surveyed students and staff rate the system acceptable or better | End-of-semester survey |

## 5. Feedback Channel

- **Primary in-app channel:** `/dashboard/feedback` (categories: Bug, Usability, Policy Question, Account/Access, Other).
- **Urgent registration-day channel:** Dedicated Registrar IT desk + phone/Telegram contact posted in a high-priority announcement during Wave 2.
- **Weekly triage:** Pilot Lead, Registrar representative, and IT Lead review all open `SUBMITTED` and `UNDER_REVIEW` feedback items every Friday and prioritize fixes.

## 6. Exit / Expansion Criteria

The pilot is considered ready to expand campus-wide only when:

1. All KPIs above are met or have an approved remediation plan.
2. Zero unresolved **High** or **Critical** defects remain in `docs/owasp-asvs-l2-checklist.md`.
3. Amharic (`am`) and Afaan Oromo (`om`) translations have been reviewed by native speakers.
4. Legal counsel has reviewed and approved the Privacy Policy, Terms of Use, and Acceptable Use pages (`src/app/legal/*`).
5. Registrar signs off that official grading, standing, credit-limit, and retake policies match JIT Senate legislation.
