import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { TrainingBuilder } from "@/components/dashboard/training-builder";
import { Button } from "@/components/ui/button";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type EditRoutinePageProps = {
  params: Promise<{
    id: string;
  }>;
};

type RoutineRecord = {
  id: string;
  name: string;
  days: [];
  tracking_duration_months?: number;
  tracking_start_date?: string;
};

export default async function EditRoutinePage({ params }: EditRoutinePageProps) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    redirect("/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isAdmin = profile?.role === "admin";

  let query = supabase.from("routines").select("id,name,days,tracking_duration_months,tracking_start_date").eq("id", id);

  if (!isAdmin) {
    query = query.eq("user_id", user.id);
  }

  const { data: routine } = await query.maybeSingle<RoutineRecord>();

  if (!routine) {
    notFound();
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Editar rutina</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">{routine.name}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Modifica los dias, ejercicios y objetivos de esta rutina.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/routines">
            <ChevronLeft className="size-4" />
            Volver
          </Link>
        </Button>
      </section>
      <TrainingBuilder
        routineId={routine.id}
        initialName={routine.name}
        initialDays={routine.days}
        initialTrackingDurationMonths={routine.tracking_duration_months}
        initialTrackingStartDate={routine.tracking_start_date}
      />
    </div>
  );
}
