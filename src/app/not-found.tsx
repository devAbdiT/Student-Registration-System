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

export default function NotFound() {
  return (
    <PageContainer>
      <div className="mx-auto max-w-lg py-8">
        <Card>
          <CardHeader>
            <p className="text-sm font-semibold text-accent">404</p>
            <CardTitle>Page not found</CardTitle>
            <CardDescription>
              The page you requested does not exist or has been moved.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Check the web address or return to the main page.
            </p>
          </CardContent>
          <CardFooter>
            <Button asChild>
              <Link href="/">Back to home</Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    </PageContainer>
  );
}
