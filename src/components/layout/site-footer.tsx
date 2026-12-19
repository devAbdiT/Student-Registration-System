import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-primary text-primary-foreground">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight">
            JIT Student Registration System
          </p>
          <p className="text-xs text-primary-foreground/80">
            Academic registration, course scheduling, add/drop workflows, and
            grade management.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-4 text-sm">
          <Link
            href="/"
            className="text-primary-foreground/85 transition-colors hover:text-primary-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Home
          </Link>
          <Link
            href="/#features"
            className="text-primary-foreground/85 transition-colors hover:text-primary-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Features
          </Link>
          <Link
            href="/login"
            className="text-primary-foreground/85 transition-colors hover:text-primary-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="text-primary-foreground/85 transition-colors hover:text-primary-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Register
          </Link>
        </nav>
      </div>
    </footer>
  );
}
