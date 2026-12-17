import { LogoutButton } from "@/components/auth/logout-button";
import { PageContainer } from "@/components/layout/page-container";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AuthenticatedUser } from "@/lib/session";

interface RoleDashboardPlaceholderProps {
  title: string;
  description: string;
  user: AuthenticatedUser;
}

export function RoleDashboardPlaceholder({
  title,
  description,
  user,
}: RoleDashboardPlaceholderProps) {
  return (
    <PageContainer
      title={title}
      description={description}
      actions={<LogoutButton />}
    >
      <Card>
        <CardHeader>
          <CardTitle>Signed-in Account</CardTitle>
          <CardDescription>
            Session verified on the server with active account status.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <p className="text-muted-foreground">Name</p>
            <p className="font-medium text-foreground">{user.name}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Email</p>
            <p className="font-medium text-foreground">{user.email}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Institutional ID</p>
            <p className="font-medium text-foreground">
              {user.institutionalId ?? "Not assigned"}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Role &amp; Status</p>
            <p className="font-medium text-foreground">
              {user.role} ·{" "}
              <span className="inline-flex rounded-full bg-success px-2 py-0.5 text-xs text-success-foreground">
                {user.status}
              </span>
            </p>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
