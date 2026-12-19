"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRightIcon,
  BellIcon,
  BookOpenIcon,
  CalendarIcon,
  ChevronDownIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  UserCircleIcon,
  XIcon,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS, ROLE_NAV_ITEMS } from "@/lib/navigation";
import type { AuthenticatedUser } from "@/lib/session";
import { cn } from "@/lib/utils";

function NavIcon({
  icon,
}: {
  icon:
    | "dashboard"
    | "profile"
    | "offerings"
    | "calendar"
    | "history"
    | "addDrop"
    | "bell";
}) {
  if (icon === "profile") {
    return <UserCircleIcon className="size-4 shrink-0" aria-hidden="true" />;
  }
  if (icon === "offerings") {
    return <BookOpenIcon className="size-4 shrink-0" aria-hidden="true" />;
  }
  if (icon === "calendar") {
    return <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />;
  }
  if (icon === "history") {
    return <HistoryIcon className="size-4 shrink-0" aria-hidden="true" />;
  }
  if (icon === "addDrop") {
    return <ArrowLeftRightIcon className="size-4 shrink-0" aria-hidden="true" />;
  }
  if (icon === "bell") {
    return <BellIcon className="size-4 shrink-0" aria-hidden="true" />;
  }
  return <LayoutDashboardIcon className="size-4 shrink-0" aria-hidden="true" />;
}

export function DashboardShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const navItems = ROLE_NAV_ITEMS[user.role];

  function handleLogout() {
    setMenuOpen(false);
    startTransition(async () => {
      await logoutAction();
    });
  }

  function renderNavLinks(onNavigate?: () => void) {
    return (
      <nav aria-label="Dashboard navigation" className="space-y-1 p-3">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )}
            >
              <NavIcon icon={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen flex-1 bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-16 items-center border-b border-sidebar-border px-4">
          <Link
            href="/dashboard"
            className="text-sm font-semibold tracking-tight text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            JIT Registration System
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
        <div className="border-t border-sidebar-border p-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            disabled={isPending}
            onClick={handleLogout}
          >
            <LogOutIcon className="size-4" aria-hidden="true" />
            {isPending ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[80vw] flex-col bg-sidebar shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
              <span className="text-sm font-semibold text-primary">
                JIT Registration
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close navigation menu"
                onClick={() => setDrawerOpen(false)}
              >
                <XIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-sidebar-border p-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2"
                disabled={isPending}
                onClick={handleLogout}
              >
                <LogOutIcon className="size-4" aria-hidden="true" />
                {isPending ? "Signing out…" : "Sign out"}
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-primary px-4 text-primary-foreground sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Open navigation menu"
              className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground focus-visible:outline-white md:hidden"
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon className="size-5" aria-hidden="true" />
            </Button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold sm:text-base md:hidden">
                JIT Registration
              </span>
              <span className="hidden rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-primary-foreground sm:inline-flex">
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>

          {/* Profile Menu */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <UserCircleIcon className="size-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[140px] truncate sm:max-w-[200px]">
                {user.name}
              </span>
              <ChevronDownIcon className="size-4 shrink-0" aria-hidden="true" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div
                  role="menu"
                  className="absolute right-0 z-20 mt-2 w-56 rounded-md border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                >
                  <div className="border-b border-border px-2.5 py-2">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </p>
                    <p className="mt-1 text-xs font-medium text-accent">
                      {ROLE_LABELS[user.role]}
                    </p>
                  </div>
                  <Link
                    href="/dashboard/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-sm hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <UserCircleIcon className="size-4" aria-hidden="true" />
                    My Profile
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isPending}
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left text-sm text-destructive hover:bg-surface focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
                  >
                    <LogOutIcon className="size-4" aria-hidden="true" />
                    {isPending ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        <main id="main-content" className="flex-1 bg-background">
          {children}
        </main>
      </div>
    </div>
  );
}
