import { redirect } from "next/navigation";
import type { UserRole } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  getRoleDashboardPath,
  getServerSession,
  type AuthenticatedUser,
} from "@/lib/session";

export class AuthorizationError extends Error {
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN";

  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
  }
}

/**
 * Server-side guard for Server Actions and Route Handlers.
 * Verifies an active session exists in PostgreSQL.
 */
export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getServerSession();
  if (!user) {
    throw new AuthorizationError(
      "UNAUTHENTICATED",
      "You must be signed in with an active account."
    );
  }
  return user;
}

/**
 * Server-side role guard for Server Actions and Route Handlers.
 */
export async function requireRole(
  allowed: UserRole | UserRole[]
): Promise<AuthenticatedUser> {
  const user = await requireUser();
  const allowedRoles = Array.isArray(allowed) ? allowed : [allowed];
  if (!allowedRoles.includes(user.role)) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You do not have permission to perform this action."
    );
  }
  return user;
}

/**
 * Page-level guard for Server Components: redirects to /login if unauthenticated.
 */
export async function requirePageUser(): Promise<AuthenticatedUser> {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Page-level role guard: redirects unauthenticated users to /login and
 * wrong-role users to their own role dashboard.
 */
export async function requirePageRole(
  allowed: UserRole | UserRole[]
): Promise<AuthenticatedUser> {
  const user = await requirePageUser();
  const allowedRoles = Array.isArray(allowed) ? allowed : [allowed];
  if (!allowedRoles.includes(user.role)) {
    redirect(getRoleDashboardPath(user.role));
  }
  return user;
}

/**
 * Verifies that the actor owns the target user record or is ADMIN/REGISTRAR.
 */
export function requireOwnRecord(
  user: AuthenticatedUser,
  targetUserId: string
): void {
  if (
    user.id === targetUserId ||
    user.role === "ADMIN" ||
    user.role === "REGISTRAR"
  ) {
    return;
  }
  throw new AuthorizationError(
    "FORBIDDEN",
    "You can only access your own records."
  );
}

/**
 * Verifies that the actor owns the given StudentProfile or is ADMIN/REGISTRAR.
 */
export async function requireOwnStudentRecord(
  user: AuthenticatedUser,
  studentProfileId: string
): Promise<void> {
  if (user.role === "ADMIN" || user.role === "REGISTRAR") {
    return;
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { id: studentProfileId },
    select: { userId: true },
  });

  if (!profile || profile.userId !== user.id) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You can only access your own student records."
    );
  }
}

/**
 * Verifies that an instructor is assigned to the given CourseOffering
 * (or the actor is ADMIN/REGISTRAR).
 */
export async function requireOwnOffering(
  user: AuthenticatedUser,
  offeringId: string
): Promise<void> {
  if (user.role === "ADMIN" || user.role === "REGISTRAR") {
    return;
  }

  if (user.role !== "INSTRUCTOR") {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only assigned instructors may access this offering."
    );
  }

  const assignment = await prisma.instructorAssignment.findFirst({
    where: {
      offeringId,
      instructor: { userId: user.id },
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You are not assigned to this course offering."
    );
  }
}

/**
 * Verifies that an instructor is actively assigned as advisor to the student
 * (or the actor is ADMIN/REGISTRAR).
 */
export async function requireOwnAdvisee(
  user: AuthenticatedUser,
  studentProfileId: string
): Promise<void> {
  if (user.role === "ADMIN" || user.role === "REGISTRAR") {
    return;
  }

  if (user.role !== "INSTRUCTOR") {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only assigned advisors may access this student."
    );
  }

  const assignment = await prisma.advisorAssignment.findFirst({
    where: {
      studentId: studentProfileId,
      isActive: true,
      instructor: { userId: user.id },
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "This student is not assigned to you as an advisee."
    );
  }
}

/**
 * Verifies that the actor belongs to or heads the target department
 * (or is ADMIN/REGISTRAR).
 */
export async function requireOwnDepartment(
  user: AuthenticatedUser,
  departmentId: string
): Promise<void> {
  if (user.role === "ADMIN" || user.role === "REGISTRAR") {
    return;
  }

  if (user.role === "INSTRUCTOR") {
    const instructor = await prisma.instructorProfile.findUnique({
      where: { userId: user.id },
      select: {
        departmentId: true,
        departmentHeadAssignments: {
          where: { departmentId, isActive: true },
          select: { id: true },
        },
      },
    });

    if (
      instructor &&
      (instructor.departmentId === departmentId ||
        instructor.departmentHeadAssignments.length > 0)
    ) {
      return;
    }
  }

  if (user.role === "STUDENT") {
    const student = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
      select: { departmentId: true },
    });
    if (student?.departmentId === departmentId) {
      return;
    }
  }

  throw new AuthorizationError(
    "FORBIDDEN",
    "You do not have access to this department."
  );
}
