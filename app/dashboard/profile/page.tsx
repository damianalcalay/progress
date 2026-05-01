import { ProfileSettings } from "@/components/dashboard/profile-settings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };
  const { data: profile } =
    supabase && user
      ? await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()
      : { data: null };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Mi perfil</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Perfil del usuario</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Gestiona tus datos básicos de acceso y cambia tu contraseña.
        </p>
      </section>
      <ProfileSettings userId={user?.id} email={user?.email} profile={profile} />
    </div>
  );
}
