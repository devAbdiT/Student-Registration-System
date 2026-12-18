"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  approveUserAction,
  changeUserRoleAction,
  deactivateUserAction,
} from "@/actions/admin-users";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { UserRole, UserStatus } from "@/generated/prisma/client";

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  institutionalId: string | null;
  role: UserRole;
  status: UserStatus;
}

const ROLES: UserRole[] = ["STUDENT", "INSTRUCTOR", "REGISTRAR", "ADMIN"];

export function UserManagementTable({
  users,
  currentAdminId,
}: {
  users: AdminUserRow[];
  currentAdminId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  function runAction(
    userId: string,
    fn: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>
  ) {
    setBusyUserId(userId);
    startTransition(async () => {
      const result = await fn();
      setBusyUserId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <Table>
        <TableHeader className="bg-surface">
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>ID</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((u) => {
            const isBusy = isPending && busyUserId === u.id;
            const isSelf = u.id === currentAdminId;

            return (
              <TableRow key={u.id}>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{u.institutionalId ?? "—"}</TableCell>
                <TableCell>
                  <select
                    aria-label={`Role for ${u.email}`}
                    value={u.role}
                    disabled={isBusy || isSelf}
                    onChange={(e) =>
                      runAction(u.id, () =>
                        changeUserRoleAction({
                          userId: u.id,
                          role: e.target.value as UserRole,
                        })
                      )
                    }
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </TableCell>
                <TableCell>
                  <span
                    className={
                      u.status === "ACTIVE"
                        ? "inline-flex rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                        : u.status === "PENDING"
                          ? "inline-flex rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                          : "inline-flex rounded-full bg-destructive px-2.5 py-0.5 text-xs font-medium text-destructive-foreground"
                    }
                  >
                    {u.status}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {u.status !== "ACTIVE" && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(u.id, () =>
                            approveUserAction({ userId: u.id })
                          )
                        }
                      >
                        Approve
                      </Button>
                    )}
                    {u.status !== "DEACTIVATED" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={isBusy || isSelf}
                        onClick={() =>
                          runAction(u.id, () =>
                            deactivateUserAction({ userId: u.id })
                          )
                        }
                      >
                        Deactivate
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
