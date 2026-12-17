import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { PageContainer } from "@/components/layout/page-container";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function RegisterPage() {
  const user = await getServerSession();
  if (user) {
    redirect(getRoleDashboardPath(user.role));
  }

  return (
    <PageContainer className="py-10 sm:py-14">
      <RegisterForm />
    </PageContainer>
  );
}
