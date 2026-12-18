import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { PageContainer } from "@/components/layout/page-container";

export default function ForgotPasswordPage() {
  return (
    <PageContainer className="py-10 sm:py-16">
      <ForgotPasswordForm />
    </PageContainer>
  );
}
