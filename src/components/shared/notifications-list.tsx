"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/notifications";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAtLabel: string;
}

export function NotificationsList({
  items,
}: {
  items: NotificationItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const hasUnread = items.some((n) => !n.isRead);

  return (
    <div className="space-y-4">
      {hasUnread && (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await markAllNotificationsReadAction();
                if (!res.ok) {
                  toast.error(res.error);
                  return;
                }
                toast.success("All notifications marked as read.");
                router.refresh();
              })
            }
          >
            Mark all as read
          </Button>
        </div>
      )}

      {items.length === 0 ? (
        <Card className="bg-surface">
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            You have no notifications yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              className={n.isRead ? "border-border" : "border-accent bg-surface"}
            >
              <CardContent className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-foreground">{n.title}</p>
                    {!n.isRead && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{n.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {n.createdAtLabel} EAT
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {n.link && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={n.link}>Open</Link>
                    </Button>
                  )}
                  {!n.isRead && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await markNotificationReadAction({
                            notificationId: n.id,
                          });
                          if (!res.ok) {
                            toast.error(res.error);
                            return;
                          }
                          router.refresh();
                        })
                      }
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
