"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ProfileValues = {
  full_name: string;
  email: string;
  weight: string;
  height: string;
  quadriceps: string;
  hip: string;
  waist: string;
  chest: string;
  arms: string;
  neck: string;
};

type ProfileSettingsProps = {
  userId?: string;
  email?: string;
  profile?: Partial<ProfileValues> | null;
};

const bodyFields = [
  { key: "weight", label: "Peso", suffix: "kg" },
  { key: "height", label: "Altura", suffix: "cm" },
  { key: "quadriceps", label: "Cuádriceps", suffix: "cm" },
  { key: "hip", label: "Cadera", suffix: "cm" },
  { key: "waist", label: "Cintura", suffix: "cm" },
  { key: "chest", label: "Pecho", suffix: "cm" },
  { key: "arms", label: "Brazos", suffix: "cm" },
  { key: "neck", label: "Cuello", suffix: "cm" },
] as const;

export function ProfileSettings({ userId, email, profile }: ProfileSettingsProps) {
  const [values, setValues] = useState<ProfileValues>({
    full_name: profile?.full_name || "",
    email: email || profile?.email || "",
    weight: toInput(profile?.weight),
    height: toInput(profile?.height),
    quadriceps: toInput(profile?.quadriceps),
    hip: toInput(profile?.hip),
    waist: toInput(profile?.waist),
    chest: toInput(profile?.chest),
    arms: toInput(profile?.arms),
    neck: toInput(profile?.neck),
  });
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateValue(key: keyof ProfileValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    const id = userId || user?.id;

    if (userError || !id) {
      setLoading(false);
      setError("No hay una sesión activa para guardar el perfil.");
      return;
    }

    const { error: upsertError } = await supabase.from("profiles").upsert({
      id,
      email: values.email,
      full_name: values.full_name,
      weight: toNumberOrNull(values.weight),
      height: toNumberOrNull(values.height),
      quadriceps: toNumberOrNull(values.quadriceps),
      hip: toNumberOrNull(values.hip),
      waist: toNumberOrNull(values.waist),
      chest: toNumberOrNull(values.chest),
      arms: toNumberOrNull(values.arms),
      neck: toNumberOrNull(values.neck),
      updated_at: new Date().toISOString(),
    });

    setLoading(false);

    if (upsertError) {
      setError(upsertError.message);
      return;
    }

    setMessage("Perfil guardado correctamente.");
  }

  async function updatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    const supabase = createSupabaseBrowserClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });

    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setPassword("");
    setMessage("Contraseña actualizada correctamente.");
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
      <Card>
        <CardHeader>
          <CardTitle>Datos personales y medidas</CardTitle>
          <CardDescription>Actualiza tu perfil físico para asociarlo a tus rutinas y métricas.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={saveProfile}>
            <div className="grid gap-4 md:grid-cols-2">
              <Label className="block">
                Nombre
                <Input
                  className="mt-2"
                  value={values.full_name}
                  onChange={(event) => updateValue("full_name", event.target.value)}
                  placeholder="Nombre y apellidos"
                />
              </Label>
              <Label className="block">
                Correo
                <Input className="mt-2" value={values.email} readOnly />
              </Label>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {bodyFields.map((field) => (
                <Label className="block" key={field.key}>
                  {field.label}
                  <div className="relative mt-2">
                    <Input
                      className="pr-10"
                      type="number"
                      min={0}
                      step="0.1"
                      value={values[field.key]}
                      onChange={(event) => updateValue(field.key, event.target.value)}
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
                      {field.suffix}
                    </span>
                  </div>
                </Label>
              ))}
            </div>

            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Guardar perfil"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cambiar contraseña</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={updatePassword}>
            <Label className="block">
              Nueva contraseña
              <Input
                className="mt-2 h-11"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                autoComplete="new-password"
                required
              />
            </Label>
            <Button type="submit" disabled={loading}>
              {loading ? "Guardando..." : "Guardar contraseña"}
            </Button>
          </form>
          {message ? <p className="mt-4 text-sm text-emerald-700 dark:text-emerald-400">{message}</p> : null}
          {error ? <p className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}

function toInput(value: unknown) {
  return value === null || value === undefined ? "" : String(value);
}

function toNumberOrNull(value: string) {
  return value.trim() === "" ? null : Number(value);
}
