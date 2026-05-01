"use client";

import Link from "next/link";
import * as React from "react";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/dashboard/profile": "Mi perfil",
  "/dashboard/routines": "Mis rutinas",
  "/dashboard/tracking": "Seguimiento",
  "/dashboard/metrics": "Metricas",
};

export function DashboardShell({
  email,
  isAdmin = false,
  children,
}: {
  email?: string;
  isAdmin?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const currentPageTitle = getPageTitle(pathname);

  return (
    <DashboardShellInner
      key={pathname}
      email={email}
      isAdmin={isAdmin}
      pathname={pathname}
      currentPageTitle={currentPageTitle}
    >
      {children}
    </DashboardShellInner>
  );
}

function DashboardShellInner({
  email,
  isAdmin,
  pathname,
  currentPageTitle,
  children,
}: {
  email?: string;
  isAdmin?: boolean;
  pathname: string;
  currentPageTitle: string;
  children: React.ReactNode;
}) {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <DashboardNav
        email={email}
        isAdmin={isAdmin}
        isOpen={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        pathname={pathname}
      />
      <div className="md:pl-64">
        <header className="sticky top-0 z-20 border-b border-border bg-background/90 px-4 py-4 backdrop-blur sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileNavOpen((current) => !current)}
                aria-label={mobileNavOpen ? "Cerrar menu" : "Abrir menu"}
              >
                <Menu className="size-5" />
              </Button>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold tracking-tight md:hidden">{currentPageTitle}</p>
                <Link className="hidden text-xl font-semibold tracking-tight md:inline-flex" href="/dashboard">
                  Arquimedes Training
                </Link>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

function getPageTitle(pathname: string) {
  if (pathname in pageTitles) return pageTitles[pathname];
  if (pathname.startsWith("/dashboard/routines/") && pathname.endsWith("/edit")) return "Editar rutina";
  return "Dashboard";
}
