import { TrainingBuilder } from "@/components/dashboard/training-builder";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ClientOption = {
  id: string;
  email: string;
  full_name: string | null;
};

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const { data: profile } =
    supabase && user ? await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle() : { data: null };
  const isAdmin = profile?.role === "admin";
  const { data: clients } =
    supabase && isAdmin
      ? await supabase.from("profiles").select("id,email,full_name").order("full_name", { ascending: true })
      : { data: [] };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Dashboard</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Panel de control fitness</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Primera versión simple para preparar rutinas, cargar datos manualmente o importar CSV.
        </p>
      </section>

      <TrainingBuilder isAdmin={isAdmin} clients={(clients || []) as ClientOption[]} currentUserId={user?.id} />
    </div>
  );
}
