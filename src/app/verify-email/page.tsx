import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <PageContainer className="py-10 sm:py-16">
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <CardTitle>
            {error ? "Email verification failed" : "Email verified"}
          </CardTitle>
          <CardDescription>
            {error
              ? "This verification link is invalid or has expired."
              : "Your email address has been verified."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {error
              ? "Please sign in or register again to request a fresh verification email."
              : "You can now sign in to access your dashboard."}
          </p>
        </CardContent>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href="/login">Go to sign in</Link>
          </Button>
        </CardFooter>
      </Card>
    </PageContainer>
  );
}
