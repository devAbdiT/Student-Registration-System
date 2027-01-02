import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Terms of Use (Draft)",
};

export default function TermsOfUsePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
            DRAFT — For Legal Review Only (Not Final Terms)
          </p>
          <CardTitle>Terms of Use</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            Access to the JIT Student Registration System is granted solely to
            authorized students, instructors, registrar staff, and administrators
            of Jimma Institute of Technology.
          </p>
          <p>
            <strong className="text-foreground">Account Responsibility:</strong> You are
            responsible for safeguarding your password, authenticator app, and
            recovery codes. Do not share accounts.
          </p>
          <p>
            <strong className="text-foreground">Official Records:</strong> Academic
            decisions, deadlines, and grading rules are governed by the official
            Jimma University Senate Legislation. This draft must be reviewed by
            university legal counsel prior to go-live.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
