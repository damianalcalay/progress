import Link from "next/link";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export default function LoginPage() {
  const configured = hasSupabaseConfig();

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-12 text-foreground">
      <Card className="w-full max-w-md">
        <CardHeader className="gap-8">
          <Link href="/dashboard" className="text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Arquimedes Training
          </Link>
          <div>
            <CardTitle className="text-3xl">Accede a tu panel</CardTitle>
            <CardDescription className="mt-3 leading-6">
            Usa el email y contraseña creados por el administrador.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>

        {!configured ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
            Falta configurar Supabase. Crea un archivo <code>.env.local</code> con
            <code> NEXT_PUBLIC_SUPABASE_URL</code> y <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
          </div>
        ) : (
          <Suspense fallback={<div className="mt-8 h-44 rounded-md bg-zinc-100 dark:bg-zinc-800" />}>
            <LoginForm />
          </Suspense>
        )}
        </CardContent>
      </Card>
    </main>
  );
}
