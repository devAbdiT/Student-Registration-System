"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { signUpAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  SIGNUP_ROLES,
  STAFF_ID_HINT,
  STUDENT_ID_HINT,
  signUpSchema,
  type SignUpRole,
} from "@/lib/validations/auth";

const ROLE_LABELS: Record<SignUpRole, string> = {
  STUDENT: "Student",
  INSTRUCTOR: "Instructor (requires admin activation)",
  REGISTRAR: "Registrar (requires admin activation)",
};

export function RegisterForm() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<SignUpRole>("STUDENT");
  const [institutionalId, setInstitutionalId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPendingMessage(null);
    setFieldErrors({});

    const parsed = signUpSchema.safeParse({
      name,
      email,
      password,
      role,
      institutionalId,
    });

    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      return;
    }

    startTransition(async () => {
      const result = await signUpAction(parsed.data);
      if (!result.ok) {
        setError(result.error);
        if (result.fieldErrors) {
          setFieldErrors(result.fieldErrors);
        }
        return;
      }

      if (result.pendingApproval) {
        setPendingMessage(
          result.message ||
            "Your account is pending administrator approval before you can sign in."
        );
        toast.success("Registration submitted for approval.");
        return;
      }

      toast.success("Account created.");
      router.push(result.redirectTo || "/dashboard/student");
      router.refresh();
    });
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>
          Register as a student or request staff access. Administrator accounts
          cannot be self-registered.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
            >
              {error}
            </div>
          )}

          {pendingMessage && (
            <div
              role="status"
              className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm font-medium text-success"
            >
              {pendingMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="text-sm font-medium text-foreground">
              Full Name
            </label>
            <Input
              id="reg-name"
              type="text"
              autoComplete="name"
              placeholder="Abebe Kebede"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              disabled={isPending}
              required
            />
            {fieldErrors.name?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.name[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-role" className="text-sm font-medium text-foreground">
              Account Role
            </label>
            <select
              id="reg-role"
              value={role}
              onChange={(e) => setRole(e.target.value as SignUpRole)}
              disabled={isPending}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring"
            >
              {SIGNUP_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {fieldErrors.role?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.role[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-id" className="text-sm font-medium text-foreground">
              Institutional ID
            </label>
            <Input
              id="reg-id"
              type="text"
              placeholder={role === "STUDENT" ? STUDENT_ID_HINT : STAFF_ID_HINT}
              value={institutionalId}
              onChange={(e) => setInstitutionalId(e.target.value)}
              aria-invalid={Boolean(fieldErrors.institutionalId)}
              disabled={isPending}
              required
            />
            <p className="text-xs text-muted-foreground">
              Format: {role === "STUDENT" ? STUDENT_ID_HINT : STAFF_ID_HINT}
            </p>
            {fieldErrors.institutionalId?.[0] && (
              <p className="text-xs text-destructive">
                {fieldErrors.institutionalId[0]}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="reg-email"
              type="email"
              autoComplete="email"
              placeholder="name@jit.edu.et"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              disabled={isPending}
              required
            />
            {fieldErrors.email?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.email[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="text-sm font-medium text-foreground">
              Password
            </label>
            <Input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              disabled={isPending}
              required
            />
            {fieldErrors.password?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.password[0]}</p>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Creating account…" : "Create account"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-accent hover:underline">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
