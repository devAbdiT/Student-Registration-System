import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { PageContainer } from "@/components/layout/page-container";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function LoginPage() {
  const user = await getServerSession();
  if (user) {
    redirect(getRoleDashboardPath(user.role));
  }

  return (
    <PageContainer className="py-10 sm:py-16">
      <LoginForm />
    </PageContainer>
  );
}
