# Student User Manual

> **Screenshots:** Insert staging screenshots under `docs/manuals/images/` before distributing to students.

## 1. Signing In & Security
1. Open `/login` and sign in with your institutional email and password.
2. Open **Security** (`/dashboard/security`) to change your password (10+ characters, uppercase, lowercase, number, symbol), manage active sessions, or optionally enable two-factor authentication (2FA).

## 2. Registering for Courses
1. Open **Available Courses** (`/dashboard/student/courses`).
2. Search/filter offerings for your department and the active semester.
3. Click **Check Eligibility** — any failed rule (hold, prerequisite, clash, credit limit, closed window) shows a clear reason.
4. Click **Confirm Registration**. Full sections place you on the **Waitlist** in order. Double-clicking will not create duplicates.

## 3. Timetable, Exams & Add/Drop
- **Timetable & Exams** (`/dashboard/student/timetable`): view weekly classes and scheduled exams, download **Export iCal (.ics)** for your phone calendar, or download your **Exam Slip PDF**.
- **Add / Drop** (`/dashboard/student/add-drop`): submit requests inside the add/drop window with a reason. Requests require advisor → department head approval.

## 4. Grades, Degree Audit & Documents
- **My Grades** (`/dashboard/student/grades`): view published grades, SGPA, CGPA, and download your grade report PDF.
- **Degree Audit** (`/dashboard/student/degree-audit`): track **Completed**, **In Progress**, and **Remaining** curriculum courses.
- **Status Letter PDF:** available via `/api/reports/status-letter`.
- **Feedback** (`/dashboard/feedback`): submit questions/issues (rate-limited to 3 per 5 minutes).
