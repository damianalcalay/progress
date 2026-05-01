import { TrackingDashboard } from "@/components/dashboard/tracking-dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function TrackingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  const { data: routines } =
    supabase && user
      ? await supabase
          .from("routines")
          .select("id,name,days,tracking_duration_months,tracking_start_date")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
      : { data: [] };

  const { data: plans, error: plansError } =
    supabase && user
      ? await supabase
          .from("tracking_plans")
          .select("id,routine_id,routine_name,duration_months,start_date,completed_dates,workout_logs")
          .eq("user_id", user.id)
      : { data: [], error: null };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Seguimiento</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Adherencia y progreso</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Marca los días completados, registra cargas por ejercicio y observa la evolución de rendimiento.
        </p>
      </section>

      <TrackingDashboard routines={routines || []} initialPlans={plans || []} initialTrackingError={plansError?.message || ""} />
    </div>
  );
}
