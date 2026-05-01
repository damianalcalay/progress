"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, EyeOff, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type SetTarget = {
  weight: string;
  reps: string;
};

type RoutineExercise = {
  id: string;
  name: string;
  sets: number;
  repetitions: string;
  rir: string;
  equipment: string;
  equipmentOther: string;
  unilateral: boolean;
  setTargets: SetTarget[];
};

type ExerciseDraft = {
  name: string;
  sets: string;
  repetitions: string;
  rir: string;
  equipment: string;
  equipmentOther: string;
  unilateral: boolean;
  setTargets: SetTarget[];
};

type RoutineDay = {
  id: string;
  title: string;
  exercises: RoutineExercise[];
  isAddingExercise: boolean;
  editingExerciseId: string | null;
  draft: ExerciseDraft;
};

type SavedRoutineDay = {
  id?: string;
  title?: string;
  exercises?: RoutineExercise[];
};

type ClientOption = {
  id: string;
  email: string;
  full_name: string | null;
};

type TrainingBuilderProps = {
  routineId?: string;
  initialName?: string;
  initialDays?: SavedRoutineDay[];
  initialTrackingDurationMonths?: number;
  initialTrackingStartDate?: string;
  isAdmin?: boolean;
  clients?: ClientOption[];
  currentUserId?: string;
};

const equipmentOptions = ["Barra Smith", "Barra Libre", "Mancuernas", "Otros"];

const emptyDraft = (): ExerciseDraft => ({
  name: "",
  sets: "3",
  repetitions: "8-10",
  rir: "",
  equipment: "Barra Smith",
  equipmentOther: "",
  unilateral: false,
  setTargets: [
    { weight: "", reps: "" },
    { weight: "", reps: "" },
    { weight: "", reps: "" },
  ],
});

export function TrainingBuilder({
  routineId,
  initialName = "",
  initialDays,
  initialTrackingDurationMonths = 3,
  initialTrackingStartDate = "",
  isAdmin = false,
  clients = [],
  currentUserId,
}: TrainingBuilderProps) {
  const [localRoutineId, setLocalRoutineId] = useState(routineId || "");
  const [routineName, setRoutineName] = useState(initialName);
  const [savedRoutineName, setSavedRoutineName] = useState(initialName);
  const [trackingDurationMonths, setTrackingDurationMonths] = useState(String(initialTrackingDurationMonths));
  const [savedTrackingDurationMonths, setSavedTrackingDurationMonths] = useState(String(initialTrackingDurationMonths));
  const [trackingStartDate, setTrackingStartDate] = useState(initialTrackingStartDate || toDateInputValue(new Date()));
  const [savedTrackingStartDate, setSavedTrackingStartDate] = useState(initialTrackingStartDate || toDateInputValue(new Date()));
  const [clientSearch, setClientSearch] = useState("");
  const [assignedUserId, setAssignedUserId] = useState(currentUserId || clients[0]?.id || "");
  const [initialNormalizedDays] = useState(() => normalizeDays(initialDays));
  const [days, setDays] = useState<RoutineDay[]>(initialNormalizedDays);
  const [savedDayTitles, setSavedDayTitles] = useState<Record<string, string>>(() =>
    createSavedDayTitles(initialNormalizedDays),
  );
  const [openDayIds, setOpenDayIds] = useState<string[]>(() => (initialNormalizedDays[0] ? [initialNormalizedDays[0].id] : []));
  const [, setDirty] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [routineNameSaved, setRoutineNameSaved] = useState(false);
  const [savedDayTitleId, setSavedDayTitleId] = useState<string | null>(null);
  const [exerciseFormScrollTarget, setExerciseFormScrollTarget] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: "day"; dayId: string; label: string }
    | { type: "exercise"; dayId: string; exerciseId: string; label: string }
    | null
  >(null);

  const filteredClients = useMemo(() => filterClients(clients, clientSearch), [clientSearch, clients]);

  useEffect(() => {
    if (!toast) return;

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 2000);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    if (!exerciseFormScrollTarget) return;

    const timeout = window.setTimeout(() => {
      const form = document.getElementById(`exercise-form-${exerciseFormScrollTarget}`);
      form?.scrollIntoView({ behavior: "smooth", block: "center" });
      setExerciseFormScrollTarget(null);
    }, 80);

    return () => window.clearTimeout(timeout);
  }, [exerciseFormScrollTarget]);

  const routineNameChanged = routineName.trim() !== savedRoutineName.trim();
  const trackingConfigChanged =
    trackingDurationMonths !== savedTrackingDurationMonths || trackingStartDate !== savedTrackingStartDate;

  async function addDay() {
    const nextDay = createDay();
    const nextDays = [...days, nextDay];
    setDays(nextDays);
    setOpenDayIds((current) => [...current, nextDay.id]);
    setDirty(true);
    await persistRoutine(nextDays, { autosave: true, label: "Día añadido y rutina actualizada." });
  }

  function updateDayTitle(dayId: string, title: string) {
    setDays((current) => current.map((day) => (day.id === dayId ? { ...day, title } : day)));
    setSavedDayTitleId(null);
    setDirty(true);
  }

  function openNewExerciseForm(dayId: string) {
    setDays((current) =>
      current.map((day) =>
        day.id === dayId
          ? { ...day, isAddingExercise: true, editingExerciseId: null, draft: emptyDraft() }
          : day,
      ),
    );
  }

  function openEditExerciseForm(dayId: string, exercise: RoutineExercise) {
    setDays((current) =>
      current.map((day) =>
        day.id === dayId
          ? {
              ...day,
              isAddingExercise: true,
              editingExerciseId: exercise.id,
              draft: exerciseToDraft(exercise),
            }
          : day,
      ),
    );
    setExerciseFormScrollTarget(`${dayId}-${exercise.id}`);
  }

  function closeExerciseForm(dayId: string) {
    setDays((current) =>
      current.map((day) =>
        day.id === dayId
          ? { ...day, isAddingExercise: false, editingExerciseId: null, draft: emptyDraft() }
          : day,
      ),
    );
  }

  function updateDraft(dayId: string, patch: Partial<ExerciseDraft>) {
    setDays((current) =>
      current.map((day) => {
        if (day.id !== dayId) return day;

        const nextDraft = { ...day.draft, ...patch };
        if (patch.sets) {
          nextDraft.setTargets = resizeSetTargets(day.draft.setTargets, Number(patch.sets));
        }

        return { ...day, draft: nextDraft };
      }),
    );
  }

  function updateDraftSet(dayId: string, setIndex: number, patch: Partial<SetTarget>) {
    setDays((current) =>
      current.map((day) => {
        if (day.id !== dayId) return day;

        const setTargets = day.draft.setTargets.map((target, index) =>
          index === setIndex ? { ...target, ...patch } : target,
        );

        return { ...day, draft: { ...day.draft, setTargets } };
      }),
    );
  }

  async function saveExercise(dayId: string) {
    const currentDay = days.find((day) => day.id === dayId);
    if (!currentDay) return;

    const validation = validateDraft(currentDay.draft);
    if (validation) {
      showError(validation);
      return;
    }

    const sets = clampNumber(Number(currentDay.draft.sets), 1, 20);
    const exercise: RoutineExercise = {
      id: currentDay.editingExerciseId || crypto.randomUUID(),
      name: currentDay.draft.name.trim(),
      sets,
      repetitions: currentDay.draft.repetitions.trim(),
      rir: currentDay.draft.rir.trim(),
      equipment: currentDay.draft.equipment,
      equipmentOther: currentDay.draft.equipmentOther.trim(),
      unilateral: currentDay.draft.unilateral,
      setTargets: resizeSetTargets(currentDay.draft.setTargets, sets),
    };

    const nextDays = days.map((day) => {
      if (day.id !== dayId) return day;

      const exercises = day.editingExerciseId
        ? day.exercises.map((item) => (item.id === day.editingExerciseId ? exercise : item))
        : [...day.exercises, exercise];

      return {
        ...day,
        exercises,
        isAddingExercise: false,
        editingExerciseId: null,
        draft: emptyDraft(),
      };
    });

    setDays(nextDays);
    setDirty(true);
    await persistRoutine(nextDays, { autosave: true });
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    let nextDays = days;

    if (deleteTarget.type === "day") {
      nextDays = renumberDays(days.filter((day) => day.id !== deleteTarget.dayId));
    } else {
      nextDays = days.map((day) =>
        day.id === deleteTarget.dayId
          ? { ...day, exercises: day.exercises.filter((exercise) => exercise.id !== deleteTarget.exerciseId) }
          : day,
      );
    }

    setDays(nextDays);
    setOpenDayIds((current) => current.filter((id) => nextDays.some((day) => day.id === id)));
    setDirty(true);
    setDeleteTarget(null);
    await persistRoutine(nextDays, {
      autosave: true,
      label: deleteTarget.type === "day" ? "Día borrado y rutina actualizada." : "Ejercicio borrado y rutina actualizada.",
    });
  }

  async function persistRoutine(nextDays = days, options?: { autosave?: boolean; label?: string }) {
    setSaving(true);
    setToast(null);

    if (!routineName.trim()) {
      setSaving(false);
      showError("Pon un nombre a la rutina antes de guardar.");
      return false;
    }

    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setSaving(false);
      showError("No hay una sesión activa para guardar la rutina.");
      return false;
    }

    const payload = nextDays.map(({ id, title, exercises }, index) => ({
      id,
      number: index + 1,
      title,
      exercises,
    }));

    const targetUserId = isAdmin && assignedUserId ? assignedUserId : user.id;
    const result = localRoutineId
      ? await supabase
          .from("routines")
          .update({
            name: routineName.trim(),
            days: payload,
            tracking_duration_months: Number(trackingDurationMonths),
            tracking_start_date: trackingStartDate,
            updated_at: new Date().toISOString(),
          })
          .eq("id", localRoutineId)
          .select("id")
          .single()
      : await supabase
          .from("routines")
          .insert({
            user_id: targetUserId,
            name: routineName.trim(),
            days: payload,
            tracking_duration_months: Number(trackingDurationMonths),
            tracking_start_date: trackingStartDate,
          })
          .select("id")
          .single();

    setSaving(false);

    if (result.error) {
      showError("Ha ocurrido algo, vuelve a intentarlo más tarde.");
      return false;
    }

    if (!localRoutineId) {
      setLocalRoutineId(result.data.id);
    }

    setDirty(false);
    setSavedRoutineName(routineName.trim());
    setSavedTrackingDurationMonths(trackingDurationMonths);
    setSavedTrackingStartDate(trackingStartDate);
    setSavedDayTitles(createSavedDayTitles(nextDays));
    showSuccess(options?.label || (options?.autosave ? "Rutina actualizada automáticamente." : "Rutina guardada."));
    return true;
  }

  function cancelRoutineNameEdit() {
    setRoutineName(savedRoutineName);
    setTrackingDurationMonths(savedTrackingDurationMonths);
    setTrackingStartDate(savedTrackingStartDate);
    setRoutineNameSaved(false);
    setDirty(false);
  }

  async function saveRoutineName() {
    const saved = await persistRoutine(days, { label: "Nombre de rutina guardado." });
    if (!saved) return;

    setRoutineNameSaved(true);
    window.setTimeout(() => setRoutineNameSaved(false), 1800);
  }

  async function saveDayTitle(dayId: string) {
    const saved = await persistRoutine(days, { label: "Título del día guardado." });
    if (!saved) return;

    setSavedDayTitleId(dayId);
    window.setTimeout(() => setSavedDayTitleId((current) => (current === dayId ? null : current)), 1800);
  }

  function cancelDayTitleEdit(dayId: string) {
    setDays((current) =>
      current.map((day) => (day.id === dayId ? { ...day, title: savedDayTitles[dayId] || "" } : day)),
    );
    setSavedDayTitleId(null);
    setDirty(false);
  }

  function hideDay(dayId: string) {
    setOpenDayIds((current) => current.filter((id) => id !== dayId));
  }

  function showSuccess(message: string) {
    setToast({ type: "success", message });
  }

  function showError(message: string) {
    setToast({ type: "error", message });
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{localRoutineId ? "Editar rutina" : "Creador de rutinas"}</CardTitle>
          <CardDescription>
            Crea la rutina desde cero: nombre, días, ejercicios, series y objetivos por serie.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {isAdmin && !localRoutineId ? (
            <Card className="border-dashed shadow-none">
              <CardHeader>
                <CardTitle className="text-base">Asignar rutina a cliente</CardTitle>
                <CardDescription>
                  Busca por nombre o correo. La lista está ordenada alfabéticamente y mantiene scroll para muchos clientes.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Label className="block">
                  Buscar cliente
                  <Input
                    className="mt-2"
                    value={clientSearch}
                    onChange={(event) => setClientSearch(event.target.value)}
                    placeholder="fran, gmail, ana..."
                  />
                </Label>
                <div className="max-h-56 overflow-y-auto rounded-md border border-border">
                  {filteredClients.length ? (
                    filteredClients.map((client) => (
                      <button
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 border-b border-border px-3 py-3 text-left text-sm last:border-b-0 hover:bg-accent ${
                          assignedUserId === client.id ? "bg-accent text-accent-foreground" : ""
                        }`}
                        type="button"
                        onClick={() => {
                          setAssignedUserId(client.id);
                          setDirty(true);
                        }}
                        key={client.id}
                      >
                        <span>
                          <span className="block font-medium">{client.full_name || client.email}</span>
                          <span className="block text-xs text-muted-foreground">{client.email}</span>
                        </span>
                        {assignedUserId === client.id ? <span className="text-xs font-medium">Seleccionado</span> : null}
                      </button>
                    ))
                  ) : (
                    <p className="p-3 text-sm text-muted-foreground">No hay clientes que coincidan.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className="space-y-3">
            <Label className="block" htmlFor="routine-name">
              Nombre de la rutina
            </Label>
            <div className="grid gap-4 md:grid-cols-3">
              <Input
                id="routine-name"
                className="h-11 md:col-span-2"
                value={routineName}
                onChange={(event) => {
                  setRoutineName(event.target.value);
                  setRoutineNameSaved(false);
                  setDirty(true);
                }}
                placeholder="Rutina hipertrofia torso 4 días"
              />
              <Label className="block">
                DuraciÃ³n del seguimiento
                <Select
                  value={trackingDurationMonths}
                  onValueChange={(value) => {
                    setTrackingDurationMonths(value);
                    setRoutineNameSaved(false);
                    setDirty(true);
                  }}
                >
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Selecciona duraciÃ³n" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 6, 8, 12].map((months) => (
                      <SelectItem value={String(months)} key={months}>
                        {months} {months === 1 ? "mes" : "meses"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Label>
            </div>
            <Label className="block max-w-sm">
              Fecha de inicio del seguimiento
              <Input
                className="mt-2 h-11"
                type="date"
                value={trackingStartDate}
                onChange={(event) => {
                  setTrackingStartDate(event.target.value);
                  setRoutineNameSaved(false);
                  setDirty(true);
                }}
              />
            </Label>
            <p className="text-sm text-muted-foreground">
              El seguimiento usarÃ¡ esta fecha de inicio y calcularÃ¡ automÃ¡ticamente la fecha de fin segÃºn la duraciÃ³n elegida.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={(!routineNameChanged && !trackingConfigChanged) || !routineName.trim() || saving}
                onClick={saveRoutineName}
              >
                {routineNameSaved ? <Check className="size-4" /> : <Save className="size-4" />}
                {routineNameSaved ? "Guardado" : saving ? "Guardando..." : "Guardar"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!routineNameChanged && !trackingConfigChanged}
                onClick={cancelRoutineNameEdit}
              >
                Cancelar
              </Button>
            </div>
          </div>

          <Accordion type="multiple" value={openDayIds} onValueChange={setOpenDayIds} className="space-y-4">
            {days.map((day, dayIndex) => (
              <AccordionItem className="overflow-hidden rounded-lg border border-border last:border-b" value={day.id} key={day.id}>
                <div className="grid cursor-pointer grid-cols-[1fr_auto] items-center gap-4 px-4 py-3 transition-colors duration-200 ease-out hover:bg-accent/35">
                  <AccordionTrigger className="min-w-0 rounded-none py-0 hover:bg-transparent">
                    <span className="truncate decoration-muted-foreground underline-offset-4 transition-colors duration-200 ease-out group-hover:underline">
                      Día {dayIndex + 1} - {day.title || "Sin título"}
                    </span>
                  </AccordionTrigger>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setDeleteTarget({ type: "day", dayId: day.id, label: `Día ${dayIndex + 1} - ${day.title || "Sin título"}` })}
                    disabled={days.length === 1}
                    aria-label={`Eliminar día ${dayIndex + 1}`}
                    title="Eliminar día"
                  >
                    <Trash2 className="size-4" />
                    Eliminar día
                  </Button>
                </div>
                <AccordionContent className="space-y-5 px-4 pt-4">
                  <div className="grid gap-3">
                    <Label className="block" htmlFor={`day-title-${day.id}`}>
                      Título del día
                      <Input
                        id={`day-title-${day.id}`}
                        className="mt-2"
                        value={day.title}
                        onChange={(event) => updateDayTitle(day.id, event.target.value)}
                        placeholder="Empuje, Tirón, Pierna..."
                      />
                    </Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={savedDayTitles[day.id] === day.title.trim() || saving}
                        onClick={() => saveDayTitle(day.id)}
                      >
                        {savedDayTitleId === day.id ? <Check className="size-4" /> : <Save className="size-4" />}
                        {savedDayTitleId === day.id ? "Guardado" : saving ? "Guardando..." : "Guardar"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={savedDayTitles[day.id] === day.title.trim()}
                        onClick={() => cancelDayTitleEdit(day.id)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Accordion type="multiple" className="space-y-3">
                      {day.exercises.map((exercise, exerciseIndex) => (
                        <Fragment key={exercise.id}>
                          <AccordionItem className="overflow-hidden rounded-lg border border-border last:border-b" value={exercise.id}>
                            <div className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 transition-colors duration-200 ease-out hover:bg-accent/35">
                              <AccordionTrigger className="min-w-0 hover:bg-transparent">
                                <div className="min-w-0 text-left">
                                  <p className="truncate font-medium decoration-muted-foreground underline-offset-4 transition-colors duration-200 ease-out group-hover:underline">
                                    Ejercicio {exerciseIndex + 1}: {exercise.name}
                                  </p>
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {exercise.sets} series · {exercise.repetitions} reps{exercise.rir ? ` · RIR ${exercise.rir}` : ""}
                                  </p>
                                </div>
                              </AccordionTrigger>
                              <div className="flex gap-2 py-3">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  onClick={() => openEditExerciseForm(day.id, exercise)}
                                  aria-label="Editar ejercicio"
                                >
                                  <Pencil className="size-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="icon"
                                  onClick={() => setDeleteTarget({ type: "exercise", dayId: day.id, exerciseId: exercise.id, label: exercise.name })}
                                  aria-label="Eliminar ejercicio"
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </div>
                            </div>
                            <AccordionContent className="space-y-3 px-4">
                              <ExerciseTraits exercise={exercise} />
                              <div className="grid gap-3 sm:grid-cols-2">
                                {exercise.setTargets.map((set, setIndex) => (
                                  <div className="rounded-md border border-border p-3 text-sm" key={`${exercise.id}-${setIndex}`}>
                                    <p className="font-medium">Serie {setIndex + 1}</p>
                                    <p className="mt-1 text-muted-foreground">
                                      Peso objetivo: {set.weight} kg · Reps objetivo: {set.reps}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                          {day.isAddingExercise && day.editingExerciseId === exercise.id ? (
                            <div
                              className="scroll-mt-24 animate-fade-in"
                              id={`exercise-form-${day.id}-${exercise.id}`}
                            >
                              <ExerciseForm
                                day={day}
                                onDraftChange={(patch) => updateDraft(day.id, patch)}
                                onSetChange={(setIndex, patch) => updateDraftSet(day.id, setIndex, patch)}
                                onCancel={() => closeExerciseForm(day.id)}
                                onSave={() => saveExercise(day.id)}
                                saving={saving}
                              />
                            </div>
                          ) : null}
                        </Fragment>
                      ))}
                    </Accordion>
                  </div>

                  {day.isAddingExercise && !day.editingExerciseId ? (
                    <ExerciseForm
                      day={day}
                      onDraftChange={(patch) => updateDraft(day.id, patch)}
                      onSetChange={(setIndex, patch) => updateDraftSet(day.id, setIndex, patch)}
                      onCancel={() => closeExerciseForm(day.id)}
                      onSave={() => saveExercise(day.id)}
                      saving={saving}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="outline" onClick={() => openNewExerciseForm(day.id)}>
                        <ChevronDown className="size-4" />
                        Añadir ejercicio
                      </Button>
                      {day.exercises.length >= 5 ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => hideDay(day.id)}
                          aria-label={`Ocultar día ${dayIndex + 1}`}
                          title="Ocultar día"
                        >
                          <EyeOff className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={addDay}>
              <Plus className="size-4" />
              {saving ? "Guardando..." : "Añadir día"}
            </Button>
          </div>

        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.type === "day" ? "Borrar día" : "Borrar ejercicio"}
        description={`¿Seguro que quieres borrar ${deleteTarget?.label || "este elemento"}? Esta acción no se puede deshacer.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
      <FloatingToast toast={toast} />
    </div>
  );
}

function ExerciseForm({
  day,
  onDraftChange,
  onSetChange,
  onCancel,
  onSave,
  saving,
}: {
  day: RoutineDay;
  onDraftChange: (patch: Partial<ExerciseDraft>) => void;
  onSetChange: (setIndex: number, patch: Partial<SetTarget>) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const isValid = !validateDraft(day.draft);

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="text-base">{day.editingExerciseId ? "Editar ejercicio" : "Nuevo ejercicio"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-4">
          <Label className="block md:col-span-2">
            Nombre del ejercicio
            <Input
              className="mt-2"
              value={day.draft.name}
              onChange={(event) => onDraftChange({ name: event.target.value })}
              placeholder="Press banca"
            />
          </Label>
          <Label className="block">
            Series
            <Input
              className="mt-2"
              type="number"
              min={1}
              max={20}
              value={day.draft.sets}
              onChange={(event) => onDraftChange({ sets: event.target.value })}
            />
          </Label>
          <Label className="block">
            Repeticiones
            <Input
              className="mt-2"
              value={day.draft.repetitions}
              onChange={(event) => onDraftChange({ repetitions: event.target.value })}
              placeholder="8-10"
            />
          </Label>
          <Label className="block">
            RIR
            <Input
              className="mt-2"
              type="number"
              min={0}
              max={10}
              value={day.draft.rir}
              onChange={(event) => onDraftChange({ rir: event.target.value })}
            />
          </Label>
        </div>

        <div className="grid gap-4 md:grid-cols-2 md:items-end">
          <Label className="block">
            Tipo de equipo
            <Select value={day.draft.equipment} onValueChange={(value) => onDraftChange({ equipment: value })}>
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Selecciona equipo" />
              </SelectTrigger>
              <SelectContent>
                {equipmentOptions.map((option) => (
                  <SelectItem value={option} key={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Label>
          <Label className="flex h-10 cursor-pointer items-center gap-3 text-sm md:mb-0">
            <Checkbox
              checked={day.draft.unilateral}
              onCheckedChange={(checked) => onDraftChange({ unilateral: checked === true })}
            />
            Unilateral
          </Label>
        </div>

        {day.draft.equipment === "Otros" ? (
          <Label className="block">
            Especificar equipo
            <Input
              className="mt-2"
              value={day.draft.equipmentOther}
              onChange={(event) => onDraftChange({ equipmentOther: event.target.value })}
              placeholder="Fitball, mancuernas rusas..."
            />
          </Label>
        ) : null}

        <div className="grid gap-3">
          {day.draft.setTargets.map((set, setIndex) => (
            <div className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-2" key={`${day.id}-draft-${setIndex}`}>
              <Label className="block">
                Peso serie {setIndex + 1}
                <Input
                  className="mt-2"
                  type="number"
                  min={0}
                  step="0.5"
                  value={set.weight}
                  onChange={(event) => onSetChange(setIndex, { weight: event.target.value })}
                  placeholder="kg"
                />
              </Label>
              <Label className="block">
                Reps serie {setIndex + 1}
                <Input
                  className="mt-2"
                  type="number"
                  min={0}
                  value={set.reps}
                  onChange={(event) => onSetChange(setIndex, { reps: event.target.value })}
                  placeholder="reps"
                />
              </Label>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={onSave} disabled={!isValid || saving}>
            <Plus className="size-4" />
            {saving ? "Guardando..." : day.editingExerciseId ? "Actualizar y guardar" : "Añadir y guardar"}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function createDay(): RoutineDay {
  return {
    id: crypto.randomUUID(),
    title: "",
    exercises: [],
    isAddingExercise: false,
    editingExerciseId: null,
    draft: emptyDraft(),
  };
}

function normalizeDays(initialDays?: SavedRoutineDay[]) {
  if (!initialDays?.length) return [createDay()];

  return initialDays.map((day) => ({
    id: day.id || crypto.randomUUID(),
    title: day.title || "",
    exercises: (day.exercises || []).map(normalizeExercise),
    isAddingExercise: false,
    editingExerciseId: null,
    draft: emptyDraft(),
  }));
}

function createSavedDayTitles(days: RoutineDay[]) {
  return Object.fromEntries(days.map((day) => [day.id, day.title.trim()]));
}

function normalizeExercise(exercise: RoutineExercise): RoutineExercise {
  return {
    ...exercise,
    id: exercise.id || crypto.randomUUID(),
    name: exercise.name || "Ejercicio",
    sets: exercise.sets || exercise.setTargets?.length || 1,
    repetitions: exercise.repetitions || "",
    rir: exercise.rir || "",
    equipment: normalizeEquipment(exercise.equipment),
    equipmentOther: exercise.equipmentOther || "",
    unilateral: Boolean(exercise.unilateral),
    setTargets: resizeSetTargets(exercise.setTargets || [], exercise.sets || exercise.setTargets?.length || 1),
  };
}

function exerciseToDraft(exercise: RoutineExercise): ExerciseDraft {
  return {
    name: exercise.name,
    sets: String(exercise.sets),
    repetitions: exercise.repetitions,
    rir: exercise.rir,
    equipment: exercise.equipment,
    equipmentOther: exercise.equipmentOther,
    unilateral: exercise.unilateral,
    setTargets: resizeSetTargets(exercise.setTargets, exercise.sets),
  };
}

function validateDraft(draft: ExerciseDraft) {
  const sets = Number(draft.sets);

  if (!draft.name.trim()) return "El ejercicio necesita nombre.";
  if (!Number.isFinite(sets) || sets < 1) return "Añade un número válido de series.";
  if (!draft.repetitions.trim()) return "Añade las repeticiones objetivo.";
  if (!draft.equipment.trim()) return "Selecciona el tipo de equipo.";
  if (draft.equipment === "Otros" && !draft.equipmentOther.trim()) return "Especifica el equipo cuando eliges Otros.";

  const targets = resizeSetTargets(draft.setTargets, sets);
  const missingTarget = targets.some((set) => !set.weight.trim() || !set.reps.trim());

  if (missingTarget) return "Añade peso y reps para todas las series.";

  return "";
}

function renumberDays(days: RoutineDay[]) {
  return days.length ? days : [createDay()];
}

function resizeSetTargets(current: SetTarget[], sets: number) {
  const size = clampNumber(sets, 1, 20);
  return Array.from({ length: size }, (_, index) => current[index] || { weight: "", reps: "" });
}

function clampNumber(value: number, min: number, max: number) {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

function toDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function ExerciseTraits({ exercise }: { exercise: Pick<RoutineExercise, "equipment" | "equipmentOther" | "unilateral"> }) {
  const equipment = exercise.equipment === "Otros" ? exercise.equipmentOther : normalizeEquipment(exercise.equipment);
  const traits = [equipment, exercise.unilateral ? "unilateral" : ""].filter(Boolean);

  if (!traits.length) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {traits.map((trait) => (
        <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground" key={trait}>
          {trait}
        </span>
      ))}
    </div>
  );
}

function normalizeEquipment(value?: string) {
  const lower = (value || "").toLowerCase();

  if (lower === "barra smith") return "Barra Smith";
  if (lower === "barra libre") return "Barra Libre";
  if (lower === "mancuernas") return "Mancuernas";
  if (value === "Otros") return "Otros";

  return value || "Barra Smith";
}

function FloatingToast({ toast }: { toast: { type: "success" | "error"; message: string } | null }) {
  if (!toast) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm animate-toast-in rounded-lg border border-border bg-card px-4 py-3 text-sm text-card-foreground shadow-lg">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 size-2 rounded-full ${
            toast.type === "success" ? "bg-emerald-500" : "bg-red-500"
          }`}
        />
        <p>{toast.message}</p>
      </div>
    </div>
  );
}

function filterClients(clients: ClientOption[], search: string) {
  const sorted = [...clients].sort((a, b) =>
    (a.full_name || a.email).localeCompare(b.full_name || b.email, "es", { sensitivity: "base" }),
  );
  const query = search.trim();

  if (!query) return sorted;

  try {
    const regex = new RegExp(query, "i");
    return sorted.filter((client) => regex.test(`${client.full_name || ""} ${client.email}`));
  } catch {
    const fallback = query.toLowerCase();
    return sorted.filter((client) => `${client.full_name || ""} ${client.email}`.toLowerCase().includes(fallback));
  }
}
