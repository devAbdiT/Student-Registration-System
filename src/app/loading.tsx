import { Loader2Icon } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";

export default function Loading() {
  return (
    <PageContainer>
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface p-8 text-center"
      >
        <Loader2Icon className="size-7 animate-spin text-primary" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Loading page…</p>
      </div>
    </PageContainer>
  );
}
