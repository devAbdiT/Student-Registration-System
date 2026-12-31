import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Acceptable Use Policy (Draft)",
};

export default function AcceptableUsePage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-wide text-destructive">
            DRAFT — For Legal Review Only (Not Final Policy)
          </p>
          <CardTitle>Acceptable Use Policy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>Users must not:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Attempt to access another user&apos;s records, grades, or sessions.</li>
            <li>Bypass rate limits, authentication, or permission checks.</li>
            <li>Upload malicious files or submit automated spam registrations.</li>
            <li>Alter or falsify official transcripts, grade sheets, or documents.</li>
          </ul>
          <p>
            Violations are logged in the append-only audit trail and may result in
            account deactivation and disciplinary review under university policy.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
