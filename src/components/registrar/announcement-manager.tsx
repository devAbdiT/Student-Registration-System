"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  archiveAnnouncementAction,
  deleteDraftAnnouncementAction,
  publishAnnouncementAction,
  saveAnnouncementDraftAction,
} from "@/actions/announcements";
import { AnnouncementsBanner } from "@/components/shared/announcements-banner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ANNOUNCEMENT_PRIORITIES,
  ANNOUNCEMENT_TARGET_ROLES,
} from "@/lib/validations/announcements";
import type {
  AnnouncementPriority,
  AnnouncementStatus,
  UserRole,
} from "@/generated/prisma/client";

export interface ManagedAnnouncementRow {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  targetRole: UserRole | null;
  status: AnnouncementStatus;
  expiresInput: string;
  expiresLabel: string | null;
  publishedLabel: string | null;
  authorName: string;
}

export function AnnouncementManager({
  items,
}: {
  items: ManagedAnnouncementRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<AnnouncementPriority>("NORMAL");
  const [targetRole, setTargetRole] = useState<
    "ALL" | "STUDENT" | "INSTRUCTOR" | "REGISTRAR" | "ADMIN"
  >("ALL");
  const [expiresAt, setExpiresAt] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setBody("");
    setPriority("NORMAL");
    setTargetRole("ALL");
    setExpiresAt("");
    setShowPreview(false);
  }

  function startEdit(item: ManagedAnnouncementRow) {
    setEditingId(item.id);
    setTitle(item.title);
    setBody(item.body);
    setPriority(item.priority);
    setTargetRole(item.targetRole ?? "ALL");
    setExpiresAt(item.expiresInput);
    setShowPreview(false);
  }

  function handleSaveDraft(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAnnouncementDraftAction({
        id: editingId ?? undefined,
        title,
        body,
        priority,
        targetRole,
        expiresAt: expiresAt || undefined,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      resetForm();
      router.refresh();
    });
  }

  function runAction(
    fn: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>
  ) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? "Edit Announcement" : "Create Announcement Draft"}
          </CardTitle>
          <CardDescription>
            Content is rendered as plain text (HTML/scripts will not run).
            Expiry dates must be in the future (Africa/Addis_Ababa time).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSaveDraft} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="ann-title" className="text-xs font-medium">
                  Title
                </label>
                <Input
                  id="ann-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Registration deadline reminder"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ann-priority" className="text-xs font-medium">
                  Priority
                </label>
                <select
                  id="ann-priority"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as AnnouncementPriority)
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {ANNOUNCEMENT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ann-role" className="text-xs font-medium">
                  Audience
                </label>
                <select
                  id="ann-role"
                  value={targetRole}
                  onChange={(e) =>
                    setTargetRole(
                      e.target.value as
                        | "ALL"
                        | "STUDENT"
                        | "INSTRUCTOR"
                        | "REGISTRAR"
                        | "ADMIN"
                    )
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {ANNOUNCEMENT_TARGET_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r === "ALL" ? "Everyone (Public + Dashboards)" : r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ann-body" className="text-xs font-medium">
                Content
              </label>
              <textarea
                id="ann-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write announcement details…"
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                required
              />
            </div>

            <div className="max-w-xs space-y-1">
              <label htmlFor="ann-expires" className="text-xs font-medium">
                Expiry Date (EAT, optional)
              </label>
              <Input
                id="ann-expires"
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={isPending}>
                {editingId ? "Save Changes" : "Save Draft"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPreview((p) => !p)}
              >
                {showPreview ? "Hide Preview" : "Preview"}
              </Button>
              {editingId && (
                <Button type="button" variant="ghost" onClick={resetForm}>
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>

          {showPreview && (
            <AnnouncementsBanner
              heading="Preview"
              items={[
                {
                  id: "preview",
                  title: title || "Untitled announcement",
                  body: body || "Announcement content preview.",
                  priority,
                  publishedLabel: null,
                  expiresLabel: expiresAt || null,
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Announcements</CardTitle>
          <CardDescription>
            Drafts, archived, and expired items are hidden from the homepage and
            dashboards.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No announcements created yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
              <Table>
                <TableHeader className="bg-surface">
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expires (EAT)</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          by {item.authorName}
                        </p>
                      </TableCell>
                      <TableCell>{item.priority}</TableCell>
                      <TableCell>{item.targetRole ?? "Everyone"}</TableCell>
                      <TableCell>
                        <span
                          className={
                            item.status === "PUBLISHED"
                              ? "rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                              : item.status === "ARCHIVED"
                                ? "rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                                : "rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                          }
                        >
                          {item.status}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {item.expiresLabel ?? "Never"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => startEdit(item)}
                          >
                            Edit
                          </Button>
                          {item.status === "DRAFT" && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isPending}
                                onClick={() =>
                                  runAction(() =>
                                    publishAnnouncementAction({ id: item.id })
                                  )
                                }
                              >
                                Publish
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                disabled={isPending}
                                onClick={() =>
                                  runAction(() =>
                                    deleteDraftAnnouncementAction({
                                      id: item.id,
                                    })
                                  )
                                }
                              >
                                Delete
                              </Button>
                            </>
                          )}
                          {item.status === "PUBLISHED" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={isPending}
                              onClick={() =>
                                runAction(() =>
                                  archiveAnnouncementAction({ id: item.id })
                                )
                              }
                            >
                              Archive
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
