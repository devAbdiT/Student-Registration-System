import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { PageContainer } from "@/components/layout/page-container";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;
  const token = params.error ? "" : params.token ?? "";

  return (
    <PageContainer className="py-10 sm:py-16">
      <ResetPasswordForm token={token} />
    </PageContainer>
  );
}
