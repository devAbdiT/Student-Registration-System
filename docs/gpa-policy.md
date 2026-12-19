# GPA & Repeated Course Policy

This document describes how Semester GPA and Cumulative GPA (CGPA) are calculated in the **JIT Student Registration System**.

## Formula

For a given set of published, graded courses:

$$\text{GPA} = \frac{\sum (\text{credits}_i \times \text{gradePoints}_i)}{\sum \text{credits}_i}$$

- Only grades where **`Grade.isPublished = true`** and **`GradeSheet.status = PUBLISHED`** are included.
- `gradePoints` come from the configured `GradingScale` / `GradeBand` table.
- Results are rounded to **2 decimal places** (or `0.00` when total credits are `0`).

## Repeated Courses

- **Semester GPA**: Includes every published graded course taken in that semester.
- **Cumulative GPA (CGPA)**: When a student repeats a course (same `Course.id`), **only the latest published attempt** (ordered by semester `startDate`, then publish/creation timestamp) counts in CGPA and cumulative credits, so repeated courses do not double-count credits.

## Hand-Calculation Example

| Course | Semester | Credits | Letter | Points | Quality Points |
| --- | --- | --- | --- | --- | --- |
| CS101 | Sem 1 (2025/2026) | 3 | D | 1.00 | 3.00 |
| MATH101 | Sem 1 (2025/2026) | 4 | A | 4.00 | 16.00 |
| CS101 (Repeat) | Sem 2 (2025/2026) | 3 | B+ | 3.50 | 10.50 |

- **Sem 1 GPA**: $(3.00 + 16.00) / (3 + 4) = 19.00 / 7 = \mathbf{2.71}$
- **Sem 2 GPA**: $10.50 / 3 = \mathbf{3.50}$
- **CGPA** (latest attempt of CS101 replaces the earlier attempt):
  $(16.00 + 10.50) / (4 + 3) = 26.50 / 7 = \mathbf{3.79}$
