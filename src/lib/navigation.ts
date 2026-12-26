import type { UserRole } from "@/generated/prisma/client";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "profile"
    | "offerings"
    | "calendar"
    | "history"
    | "addDrop"
    | "bell";
}

/**
 * Navigation menus per role.
 * Rule: Only include menu items whose pages actually exist (no dead links).
 */
export const ROLE_NAV_ITEMS: Record<UserRole, DashboardNavItem[]> = {
  STUDENT: [
    { label: "Dashboard", href: "/dashboard/student", icon: "dashboard" },
    {
      label: "Available Courses",
      href: "/dashboard/student/courses",
      icon: "offerings",
    },
    {
      label: "Timetable & Exams",
      href: "/dashboard/student/timetable",
      icon: "calendar",
    },
    {
      label: "Add / Drop",
      href: "/dashboard/student/add-drop",
      icon: "addDrop",
    },
    {
      label: "Registration History",
      href: "/dashboard/student/history",
      icon: "history",
    },
    {
      label: "My Grades",
      href: "/dashboard/student/grades",
      icon: "offerings",
    },
    {
      label: "Degree Audit",
      href: "/dashboard/student/degree-audit",
      icon: "history",
    },
    {
      label: "Notifications",
      href: "/dashboard/notifications",
      icon: "bell",
    },
    { label: "Feedback", href: "/dashboard/feedback", icon: "profile" },
    { label: "Security", href: "/dashboard/security", icon: "profile" },
    { label: "My Profile", href: "/dashboard/profile", icon: "profile" },
  ],
  INSTRUCTOR: [
    { label: "Dashboard", href: "/dashboard/instructor", icon: "dashboard" },
    {
      label: "My Offerings",
      href: "/dashboard/instructor/offerings",
      icon: "offerings",
    },
    {
      label: "Approvals",
      href: "/dashboard/instructor/approvals",
      icon: "addDrop",
    },
    {
      label: "Grade Sheets",
      href: "/dashboard/instructor/grade-sheets",
      icon: "history",
    },
    {
      label: "Notifications",
      href: "/dashboard/notifications",
      icon: "bell",
    },
    { label: "Feedback", href: "/dashboard/feedback", icon: "profile" },
    { label: "Security", href: "/dashboard/security", icon: "profile" },
    { label: "My Profile", href: "/dashboard/profile", icon: "profile" },
  ],
  REGISTRAR: [
    { label: "Dashboard", href: "/dashboard/registrar", icon: "dashboard" },
    {
      label: "Registrations",
      href: "/dashboard/registrar/registrations",
      icon: "history",
    },
    {
      label: "Academic Holds",
      href: "/dashboard/registrar/holds",
      icon: "addDrop",
    },
    {
      label: "Academic Standing",
      href: "/dashboard/admin/academic-standing",
      icon: "history",
    },
    {
      label: "Approvals",
      href: "/dashboard/instructor/approvals",
      icon: "addDrop",
    },
    {
      label: "Grade Sheets",
      href: "/dashboard/instructor/grade-sheets",
      icon: "history",
    },
    {
      label: "Calendar & Policy",
      href: "/dashboard/admin/calendar",
      icon: "calendar",
    },
    {
      label: "Rooms & Exams",
      href: "/dashboard/admin/rooms-exams",
      icon: "offerings",
    },
    {
      label: "Announcements",
      href: "/dashboard/registrar/announcements",
      icon: "bell",
    },
    {
      label: "Feedback Inbox",
      href: "/dashboard/registrar/feedback",
      icon: "history",
    },
    {
      label: "Reports",
      href: "/dashboard/registrar/reports",
      icon: "offerings",
    },
    {
      label: "Bulk Import",
      href: "/dashboard/admin/imports",
      icon: "history",
    },
    {
      label: "Notifications",
      href: "/dashboard/notifications",
      icon: "bell",
    },
    { label: "Feedback", href: "/dashboard/feedback", icon: "profile" },
    { label: "Security", href: "/dashboard/security", icon: "profile" },
    { label: "My Profile", href: "/dashboard/profile", icon: "profile" },
  ],
  ADMIN: [
    { label: "Dashboard", href: "/dashboard/admin", icon: "dashboard" },
    {
      label: "Course Offerings",
      href: "/dashboard/admin/offerings",
      icon: "offerings",
    },
    {
      label: "Grading Scale",
      href: "/dashboard/admin/grading-scale",
      icon: "offerings",
    },
    {
      label: "Records",
      href: "/dashboard/admin/records",
      icon: "profile",
    },
    {
      label: "Activity Logs",
      href: "/dashboard/admin/logs",
      icon: "history",
    },
    {
      label: "System Settings",
      href: "/dashboard/admin/settings",
      icon: "calendar",
    },
    {
      label: "Registrations",
      href: "/dashboard/registrar/registrations",
      icon: "history",
    },
    {
      label: "Academic Holds",
      href: "/dashboard/registrar/holds",
      icon: "addDrop",
    },
    {
      label: "Academic Standing",
      href: "/dashboard/admin/academic-standing",
      icon: "history",
    },
    {
      label: "Approvals",
      href: "/dashboard/instructor/approvals",
      icon: "addDrop",
    },
    {
      label: "Grade Sheets",
      href: "/dashboard/instructor/grade-sheets",
      icon: "history",
    },
    {
      label: "Calendar & Policy",
      href: "/dashboard/admin/calendar",
      icon: "calendar",
    },
    {
      label: "Rooms & Exams",
      href: "/dashboard/admin/rooms-exams",
      icon: "offerings",
    },
    {
      label: "Announcements",
      href: "/dashboard/registrar/announcements",
      icon: "bell",
    },
    {
      label: "Feedback Inbox",
      href: "/dashboard/registrar/feedback",
      icon: "history",
    },
    {
      label: "Reports",
      href: "/dashboard/registrar/reports",
      icon: "offerings",
    },
    {
      label: "Bulk Import",
      href: "/dashboard/admin/imports",
      icon: "history",
    },
    {
      label: "Notifications",
      href: "/dashboard/notifications",
      icon: "bell",
    },
    { label: "Feedback", href: "/dashboard/feedback", icon: "profile" },
    { label: "Security", href: "/dashboard/security", icon: "profile" },
    { label: "My Profile", href: "/dashboard/profile", icon: "profile" },
  ],
};

export const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: "Student",
  INSTRUCTOR: "Instructor",
  REGISTRAR: "Registrar",
  ADMIN: "Administrator",
};
