import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnnouncementPriority } from "@/generated/prisma/client";

export interface AnnouncementBannerItem {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  publishedLabel: string | null;
  expiresLabel: string | null;
}

function priorityClass(priority: AnnouncementPriority): string {
  switch (priority) {
    case "HIGH":
      return "bg-destructive text-destructive-foreground";
    case "IMPORTANT":
      return "bg-accent text-accent-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

/**
 * Renders active announcements using standard React text escaping only
 * (never dangerouslySetInnerHTML), so script/HTML tags typed into content never run.
 */
export function AnnouncementsBanner({
  items,
  heading = "Announcements",
}: {
  items: AnnouncementBannerItem[];
  heading?: string;
}) {
  if (items.length === 0) return null;

  return (
    <Card className="border-primary/20 bg-surface">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">{heading}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="rounded-md border border-border bg-card p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-foreground">{item.title}</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityClass(item.priority)}`}
              >
                {item.priority}
              </span>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
              {item.body}
            </p>
            {(item.publishedLabel || item.expiresLabel) && (
              <p className="mt-2 text-xs text-muted-foreground">
                {item.publishedLabel
                  ? `Published: ${item.publishedLabel} EAT`
                  : ""}
                {item.publishedLabel && item.expiresLabel ? " · " : ""}
                {item.expiresLabel ? `Expires: ${item.expiresLabel} EAT` : ""}
              </p>
            )}
          </article>
        ))}
      </CardContent>
    </Card>
  );
}
