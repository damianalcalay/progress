import Link from "next/link";
import { Plus } from "lucide-react";
import { RoutinesView, type SavedRoutine } from "@/components/dashboard/routines-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function RoutinesPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  const { data: routines, error } =
    supabase && user
      ? await supabase
          .from("routines")
          .select("id,name,days,created_at,tracking_duration_months,tracking_start_date")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
      : { data: [], error: null };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Mis rutinas</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">Rutinas guardadas</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Aquí aparecen las rutinas creadas y guardadas en Supabase.
          </p>
        </div>
        <Button asChild>
          <Link href="/dashboard">
            <Plus className="size-4" />
            Añadir rutina
          </Link>
        </Button>
      </section>

      {error ? (
        <Card>
          <CardContent className="p-6 text-sm text-red-600 dark:text-red-400">{error.message}</CardContent>
        </Card>
      ) : null}

      {routines?.length ? (
        <RoutinesView routines={routines as SavedRoutine[]} />
      ) : (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Todavía no hay rutinas guardadas. Crea una desde el dashboard y pulsa Guardar rutina.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
