import { headers } from "next/headers";
import { SecuritySettings } from "@/components/dashboard/security-settings";
import { PageContainer } from "@/components/layout/page-container";
import { auth } from "@/lib/auth";
import { requirePageUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { isTwoFactorRequiredForRole } from "@/lib/security-core";

export default async function SecurityPage() {
  const user = await requirePageUser();
  const currentSession = await auth.api.getSession({
    headers: await headers(),
  });

  const [sessions, dbUser] = await Promise.all([
    prisma.session.findMany({
      where: {
        userId: user.id,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: user.id },
      select: { twoFactorEnabled: true },
    }),
  ]);

  const currentId = currentSession?.session?.id ?? null;

  return (
    <PageContainer
      title="Security Settings"
      description="Manage two-factor authentication, password strength, and active sessions."
    >
      <SecuritySettings
        sessions={sessions.map((s) => ({
          id: s.id,
          ipAddress: s.ipAddress,
          userAgent: s.userAgent,
          createdAt: s.createdAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          isCurrent: s.id === currentId,
        }))}
        twoFactorEnabled={dbUser?.twoFactorEnabled ?? false}
        twoFactorRequired={isTwoFactorRequiredForRole(user.role)}
      />
    </PageContainer>
  );
}
