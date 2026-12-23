# Project Assumptions & Registrar Policy Questions

## Official Reference Checked (`ju.edu.et`)
Public academic information from Jimma University (`https://ju.edu.et/`) was reviewed in **Phase P3**. Because specific faculty/JiT updates can differ by cohort, **every numeric rule is stored in database configuration** rather than hard-coded.

| Area | Placeholder / `ju.edu.et` Reference Configured | Status |
| --- | --- | --- |
| Grading Scale | 4.0 scale (`A+`/`A`=4.0, `A-`=3.7, `B+`=3.3, `B`=3.0, `B-`=2.7, `C+`=2.3, `C`=2.0, `C-`=1.7, `D`=1.0, `F`=0.0) + special non-GPA grades (`I`, `W`, `NG` with `countsInGpa = false`) | **Needs Registrar confirmation** (check whether JiT uses `3.75/3.5/2.75/2.5/1.75` Ethiopian harmonized points for your cohort) |
| Standing Thresholds | Default policy: Good Standing `>= 2.00`, Warning `>= 1.75`, Probation `>= 1.50`, Dismissal `< 1.50`, max 2 consecutive probation semesters. (`ju.edu.et` also notes freshman Sem 1 thresholds: `>1.74`, `1.50–1.74`, `1.25–1.49` ADR, `<1.25` AD.) | **Needs Registrar confirmation** (year-by-year rules) |
| Auto-Holds | `PROBATION`: hold off by default; `DISMISSAL`: blocking academic hold on after staff review | **Needs Registrar confirmation** |
| Credit Limits by Standing | Good Standing `12–19` (overload requires `CGPA >= 2.50`), Warning `12–16`, Probation `9–15`, Dismissal `0–0`, Summer max `8` | **Needs Registrar confirmation** |
| Retake & Grade Replacement | `LATEST_ATTEMPT`, max `3` attempts, eligible letters `D,F,NG` (also supports `HIGHEST_GRADE` and `AVERAGE_ALL`) | **Needs Registrar confirmation** |
| Programs & Curricula | Backfill creates one placeholder `BSc in <Department>` + `2025/2026-v1 (Placeholder)` per existing department | **Needs Registrar input** (upload real JiT curricula) |

## Institutional & System Assumptions
- **Timezone:** All registration, add/drop, announcement expiry, and report generation timestamps are evaluated and displayed in Ethiopian time (`Africa/Addis_Ababa`, UTC+3).
- **Single active semester:** Only one `Semester` can have `isActive = true` at a time (enforced via PostgreSQL partial unique index).
- **No invented branding:** No university logo image or fabricated statistics are included in the UI.
- **Role self-registration:** `ADMIN` self-registration is blocked. Staff accounts start as `PENDING` until activated by an `ADMIN`.
- **Self-service profile changes:** Better Auth user update hooks block users from modifying `role`, `status`, `institutionalId`, or `twoFactorEnabled`.
- **Shared rate limiting:** PostgreSQL-backed (`RateLimitBucket`), safe across multiple server instances with in-memory fallback.
- **Email delivery:** When `RESEND_API_KEY` and `EMAIL_FROM` are unset in development, verification and password-reset links print to the server terminal.

## Questions to Ask the JIT Registrar's Office
1. Does JiT use `3.7 / 3.3 / 2.7 / 2.3 / 1.7` or `3.75 / 3.5 / 2.75 / 2.5 / 1.75` on the 4.0 scale for current cohorts?
2. Which special grades (`I`, `W`, `NG`, `P`, `NP`, `DO`, etc.) exist, and which are excluded from GPA?
3. What are the exact year-by-year SGPA/CGPA cutoffs for Good Standing, Warning, Probation, ADR, and AD?
4. When a student repeats a course, does the **latest** attempt replace the old one, the **highest** grade count, or do **all attempts** average?
5. What are the official min/max credit hours (or ECTS) per standing status and for summer terms?
6. Should `PROBATION` create an automatic advisory or blocking hold, or only `DISMISSAL`?
