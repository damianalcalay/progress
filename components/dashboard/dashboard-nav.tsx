"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SignOutButton } from "./sign-out-button";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/profile", label: "Mi perfil" },
  { href: "/dashboard/routines", label: "Mis rutinas" },
  { href: "/dashboard/tracking", label: "Seguimiento" },
  { href: "/dashboard/metrics", label: "Metricas" },
];

export function DashboardNav({
  email,
  isAdmin = false,
  isOpen = false,
  onClose,
  pathname = "/dashboard",
}: {
  email?: string;
  isAdmin?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
  pathname?: string;
}) {
  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/45 transition-opacity md:hidden",
          isOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex min-h-dvh w-72 max-w-[85vw] flex-col border-r border-border bg-muted p-5 shadow-xl transition-transform duration-200 ease-out md:w-64 md:max-w-none md:translate-x-0 md:shadow-none",
          isOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-start justify-between gap-3 md:block">
          <div>
            <Link href="/dashboard" className="block w-fit rounded-md bg-background p-1" aria-label="Ir al dashboard" onClick={onClose}>
              <Image
                src="/small-logo.png"
                alt="Arquimedes Training"
                width={112}
                height={112}
                priority
                className="h-16 w-auto"
              />
            </Link>
            <p className="mt-2 truncate text-xs text-muted-foreground">{email || "Usuario"}</p>
            {isAdmin ? (
              <span className="mt-3 inline-flex w-fit rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground">
                Vista admin
              </span>
            ) : null}
          </div>
          <Button type="button" variant="ghost" size="icon" className="md:hidden" onClick={onClose} aria-label="Cerrar menu">
            <X className="size-5" />
          </Button>
        </div>
        <nav className="mt-10 flex flex-col gap-2">
          {links.map((link) => {
            const active = pathname === link.href || (link.href !== "/dashboard" && pathname.startsWith(link.href));

            return (
              <Button
                asChild
                className={cn(
                  "justify-start",
                  active ? "bg-background text-foreground shadow-sm" : "hover:bg-background hover:text-foreground",
                )}
                variant={active ? "secondary" : "ghost"}
                key={link.href}
              >
                <Link href={link.href} onClick={onClose}>
                  {link.label}
                </Link>
              </Button>
            );
          })}
        </nav>
        <SignOutButton />
      </aside>
    </>
  );
}
