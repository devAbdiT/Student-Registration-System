import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { UserRole, UserStatus } from "@/generated/prisma/client";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  institutionalId: string | null;
  role: UserRole;
  status: UserStatus;
}

export function getRoleDashboardPath(role: UserRole): string {
  switch (role) {
    case "STUDENT":
      return "/dashboard/student";
    case "INSTRUCTOR":
      return "/dashboard/instructor";
    case "REGISTRAR":
      return "/dashboard/registrar";
    case "ADMIN":
      return "/dashboard/admin";
  }
}

/**
 * Returns the active authenticated user for the current request, or null if
 * unauthenticated or if the account is PENDING / DEACTIVATED.
 */
export async function getServerSession(): Promise<AuthenticatedUser | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      institutionalId: true,
      role: true,
      status: true,
    },
  });

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  return user;
}
