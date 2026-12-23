"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  changePasswordAction,
  revokeSessionAction,
  signOutEverywhereAction,
} from "@/actions/security";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export interface ActiveSessionRow {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

interface SecuritySettingsProps {
  sessions: ActiveSessionRow[];
  twoFactorEnabled: boolean;
  twoFactorRequired: boolean;
}

export function SecuritySettings({
  sessions,
  twoFactorEnabled: initialEnabled,
  twoFactorRequired,
}: SecuritySettingsProps) {
  const [isPending, startTransition] = useTransition();

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // 2FA setup state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(initialEnabled);
  const [twoFaPassword, setTwoFaPassword] = useState("");
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [totpCode, setTotpCode] = useState("");

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await changePasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    });
  }

  function handleRevoke(sessionId: string) {
    startTransition(async () => {
      const res = await revokeSessionAction({ sessionId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
    });
  }

  function handleEnable2FA(e: React.FormEvent) {
    e.preventDefault();
    if (!twoFaPassword) {
      toast.error("Enter your current password to start 2FA setup.");
      return;
    }
    startTransition(async () => {
      const { data, error } = await authClient.twoFactor.enable({
        password: twoFaPassword,
      });
      if (error) {
        toast.error(error.message || "Could not start 2FA setup.");
        return;
      }
      if (data && "totpURI" in data) {
        setTotpUri(data.totpURI);
        setBackupCodes(data.backupCodes);
        setTwoFaPassword("");
        toast.success("Scan the setup URI in your authenticator app and confirm the 6-digit code.");
      } else {
        toast.error("TOTP authenticator setup is unavailable.");
      }
    });
  }

  function handleVerify2FA(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const { error } = await authClient.twoFactor.verifyTotp({
        code: totpCode.trim(),
      });
      if (error) {
        toast.error(error.message || "Invalid verification code.");
        return;
      }
      setTwoFactorEnabled(true);
      setTotpUri(null);
      setTotpCode("");
      toast.success("Two-factor authentication is now enabled.");
    });
  }

  function handleDisable2FA(e: React.FormEvent) {
    e.preventDefault();
    if (twoFactorRequired) {
      toast.error("2FA is required for Administrator and Registrar accounts.");
      return;
    }
    startTransition(async () => {
      const { error } = await authClient.twoFactor.disable({
        password: twoFaPassword,
      });
      if (error) {
        toast.error(error.message || "Could not disable 2FA.");
        return;
      }
      setTwoFactorEnabled(false);
      setTwoFaPassword("");
      setBackupCodes(null);
      toast.success("Two-factor authentication disabled.");
    });
  }

  return (
    <div className="space-y-6">
      {twoFactorRequired && !twoFactorEnabled && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <strong>Action required:</strong> Two-factor authentication (authenticator app) is
          mandatory for your role. Enable it below before continuing sensitive operations.
        </div>
      )}

      {/* Two-Factor Authentication */}
      <Card>
        <CardHeader>
          <CardTitle>Two-Factor Authentication (Authenticator App)</CardTitle>
          <CardDescription>
            {twoFactorRequired
              ? "Required for Administrator and Registrar accounts."
              : "Optional extra protection for your account."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm">
            Status:{" "}
            <strong className={twoFactorEnabled ? "text-success" : "text-muted-foreground"}>
              {twoFactorEnabled ? "Enabled" : "Not enabled"}
            </strong>
          </p>

          {!twoFactorEnabled && !totpUri && (
            <form onSubmit={handleEnable2FA} className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="password"
                value={twoFaPassword}
                onChange={(e) => setTwoFaPassword(e.target.value)}
                placeholder="Confirm your current password"
                aria-label="Current password for 2FA setup"
                required
              />
              <Button type="submit" disabled={isPending}>
                Set up 2FA
              </Button>
            </form>
          )}

          {totpUri && (
            <div className="space-y-3 rounded-lg border bg-muted/40 p-4">
              <p className="text-sm font-medium">
                1. Add this URI to Google Authenticator, Microsoft Authenticator, or Authy:
              </p>
              <code className="block break-all rounded bg-background p-2 text-xs">
                {totpUri}
              </code>
              {backupCodes && backupCodes.length > 0 && (
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    2. Save these recovery codes in a safe place (shown once):
                  </p>
                  <div className="grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-3">
                    {backupCodes.map((code) => (
                      <span key={code} className="rounded bg-background px-2 py-1">
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <form onSubmit={handleVerify2FA} className="flex flex-col gap-3 sm:flex-row">
                <Input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  aria-label="6-digit authenticator code"
                  required
                />
                <Button type="submit" disabled={isPending}>
                  Verify & Enable
                </Button>
              </form>
            </div>
          )}

          {twoFactorEnabled && !twoFactorRequired && (
            <form onSubmit={handleDisable2FA} className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="password"
                value={twoFaPassword}
                onChange={(e) => setTwoFaPassword(e.target.value)}
                placeholder="Current password to disable 2FA"
                aria-label="Current password to disable 2FA"
                required
              />
              <Button type="submit" variant="outline" disabled={isPending}>
                Disable 2FA
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
          <CardDescription>
            Minimum 10 characters with uppercase, lowercase, number, and symbol.
            Changing your password signs out all other devices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="max-w-md space-y-3">
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              aria-label="Current password"
              required
            />
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password"
              aria-label="New password"
              required
            />
            <Input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              aria-label="Confirm new password"
              required
            />
            <Button type="submit" disabled={isPending}>
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Active Sessions */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Active Sessions</CardTitle>
            <CardDescription>
              Devices currently signed into your account. Sessions expire after 7 days.
            </CardDescription>
          </div>
          <form action={signOutEverywhereAction}>
            <Button type="submit" variant="destructive" size="sm">
              Sign Out Everywhere
            </Button>
          </form>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active sessions found.</p>
          ) : (
            <ul className="divide-y">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-0.5 text-sm">
                    <p className="font-medium">
                      {s.userAgent || "Unknown browser / device"}{" "}
                      {s.isCurrent && (
                        <span className="ml-2 rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">
                          Current
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      IP: {s.ipAddress || "—"} · Signed in:{" "}
                      {new Date(s.createdAt).toLocaleString()} · Expires:{" "}
                      {new Date(s.expiresAt).toLocaleString()}
                    </p>
                  </div>
                  {!s.isCurrent && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleRevoke(s.id)}
                    >
                      Revoke
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
