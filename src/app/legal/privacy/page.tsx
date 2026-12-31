import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Privacy Policy (Draft)",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
            DRAFT — For Legal Review Only (Not Final Policy)
          </p>
          <CardTitle>Privacy Policy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            The JIT Student Registration System collects only institutional account
            and academic information required to administer course registration,
            scheduling, grading, academic standing, and official records.
          </p>
          <p>
            <strong className="text-foreground">Data Protection:</strong> Passwords are
            hashed with bcrypt. Uploaded documents are stored in private, non-public
            storage. Audit logs redact passwords, tokens, and secrets.
          </p>
          <p>
            <strong className="text-foreground">Data Requests:</strong> Students and
            staff may submit export or correction requests through the registrar.
            Retention periods and deletion rules must be finalized by Jimma
            University legal counsel before production launch.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
