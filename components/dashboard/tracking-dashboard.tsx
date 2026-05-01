"use client";

import * as React from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Save } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Routine = {
  id: string;
  name: string;
  days: RoutineDay[];
  tracking_duration_months?: number;
  tracking_start_date?: string;
};

type RoutineDay = {
  id?: string;
  number?: number;
  title?: string;
  exercises?: RoutineExercise[];
};

type RoutineExercise = {
  name?: string;
  sets?: number;
  repetitions?: string;
  rir?: string;
  setTargets?: { weight?: string; reps?: string }[];
};

type TrackingPlan = {
  id: string;
  routine_id: string;
  routine_name: string;
  duration_months: number;
  start_date: string;
  completed_dates: string[];
  workout_logs: WorkoutLog[];
};

type WorkoutLog = {
  id: string;
  date: string;
  routineDayKey?: string;
  dayTitle?: string;
  exerciseKey: string;
  exerciseName: string;
  weights: string[];
  reps: string[];
  averageWeight: number;
};

type RoutineDayOption = {
  key: string;
  number: number;
  title: string;
  exercises: ExerciseOption[];
};

type ExerciseOption = {
  key: string;
  name: string;
  sets: number;
  repetitions: string;
  rir: string;
  dayKey: string;
  dayTitle: string;
  label: string;
};

type ExerciseDraftValues = {
  weights: string[];
  reps: string[];
};

export function TrackingDashboard({
  routines,
  initialPlans,
  initialTrackingError = "",
}: {
  routines: Routine[];
  initialPlans: TrackingPlan[];
  initialTrackingError?: string;
}) {
  const [selectedRoutineId, setSelectedRoutineId] = React.useState(routines[0]?.id || "");
  const selectedRoutine = routines.find((routine) => routine.id === selectedRoutineId);
  const existingPlan = initialPlans.find((plan) => plan.routine_id === selectedRoutineId);

  if (!routines.length) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Crea una rutina antes de iniciar un seguimiento.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <Card>
        <Accordion type="single" defaultValue="routine" collapsible>
          <AccordionItem value="routine" className="border-b-0">
            <AccordionTrigger className="cursor-pointer rounded-t-lg px-6 py-5 hover:bg-accent/35">
              <div className="text-left">
                <CardTitle>Rutina en seguimiento</CardTitle>
                <CardDescription className="mt-2">Selecciona la rutina que quieres trabajar.</CardDescription>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-6 pb-6 pt-4">
              <Label className="block max-w-xl">
                Rutina
                <Select value={selectedRoutineId} onValueChange={setSelectedRoutineId}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Selecciona rutina" />
                  </SelectTrigger>
                  <SelectContent>
                    {routines.map((routine) => (
                      <SelectItem value={routine.id} key={routine.id}>
                        {routine.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Label>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Card>

      {selectedRoutine ? (
        <TrackingPlanPanel
          key={`${selectedRoutine.id}-${existingPlan?.id || "new"}`}
          routine={selectedRoutine}
          initialPlan={existingPlan}
          initialTrackingError={initialTrackingError}
        />
      ) : null}
    </div>
  );
}

function TrackingPlanPanel({
  routine,
  initialPlan,
  initialTrackingError,
}: {
  routine: Routine;
  initialPlan?: TrackingPlan;
  initialTrackingError?: string;
}) {
  const dayOptions = React.useMemo(() => buildRoutineDayOptions(routine), [routine]);
  const firstDay = dayOptions[0];
  const allExercises = React.useMemo(() => dayOptions.flatMap((day) => day.exercises), [dayOptions]);
  const trackingDurationMonths = routine.tracking_duration_months || initialPlan?.duration_months || 3;
  const routineStartDate = routine.tracking_start_date || initialPlan?.start_date || todayKey();
  const routineEndDate = React.useMemo(
    () => addMonthsToDateKey(routineStartDate, trackingDurationMonths),
    [routineStartDate, trackingDurationMonths],
  );
  const [planId, setPlanId] = React.useState(initialPlan?.id || "");
  const [completedDates, setCompletedDates] = React.useState<string[]>(initialPlan?.completed_dates || []);
  const [workoutLogs, setWorkoutLogs] = React.useState<WorkoutLog[]>(normalizeWorkoutLogs(initialPlan?.workout_logs || []));
  const [selectedRoutineDayKey, setSelectedRoutineDayKey] = React.useState(firstDay?.key || "");
  const [chartExerciseKey, setChartExerciseKey] = React.useState(firstDay?.exercises[0]?.key || "");
  const [logDate, setLogDate] = React.useState(routineStartDate);
  const [selectedCalendarDate, setSelectedCalendarDate] = React.useState(routineStartDate);
  const [draftState, setDraftState] = React.useState<{
    key: string;
    drafts: Record<string, ExerciseDraftValues>;
  }>({ key: "", drafts: {} });
  const [visibleMonth, setVisibleMonth] = React.useState(() => new Date(`${routineStartDate}T00:00:00`));
  const [calendarAnimationKey, setCalendarAnimationKey] = React.useState(0);
  const [openSections, setOpenSections] = React.useState<string[]>(["calendar"]);
  const [showConfetti, setShowConfetti] = React.useState(false);
  const [status, setStatus] = React.useState("");
  const [error, setError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [storageMode, setStorageMode] = React.useState<"remote" | "local">(
    isTrackingTableMissing(initialTrackingError) ? "local" : "remote",
  );
  const calendarRef = React.useRef<HTMLDivElement>(null);
  const progressRef = React.useRef<HTMLDivElement>(null);

  const resolvedRoutineDayKey = dayOptions.some((day) => day.key === selectedRoutineDayKey)
    ? selectedRoutineDayKey
    : firstDay?.key || "";
  const selectedRoutineDay = dayOptions.find((day) => day.key === resolvedRoutineDayKey) || firstDay;
  const baseDrafts = React.useMemo(
    () => buildExerciseDrafts(selectedRoutineDay?.exercises || [], workoutLogs, logDate, selectedRoutineDay?.key || ""),
    [logDate, selectedRoutineDay, workoutLogs],
  );
  const draftStateKey = React.useMemo(
    () => buildDraftStateKey(selectedRoutineDay?.key || "", logDate, workoutLogs),
    [logDate, selectedRoutineDay, workoutLogs],
  );
  const exerciseDrafts = draftState.key === draftStateKey ? draftState.drafts : baseDrafts;
  const resolvedChartExerciseKey =
    selectedRoutineDay?.exercises.some((exercise) => exercise.key === chartExerciseKey)
      ? chartExerciseKey
      : selectedRoutineDay?.exercises[0]?.key || "";
  const selectedDateLogs = React.useMemo(
    () => workoutLogs.filter((log) => log.date === selectedCalendarDate),
    [selectedCalendarDate, workoutLogs],
  );
  const chartLogs = React.useMemo(
    () => workoutLogs.filter((log) => log.exerciseKey === resolvedChartExerciseKey).sort(compareLogs),
    [resolvedChartExerciseKey, workoutLogs],
  );
  const calendarDays = React.useMemo(() => buildCalendarDays(routineStartDate, trackingDurationMonths), [routineStartDate, trackingDurationMonths]);
  const visibleMonthDays = React.useMemo(() => buildMonthDays(visibleMonth), [visibleMonth]);
  const firstExerciseKey = selectedRoutineDay?.exercises[0]?.key || "";
  const calendarDayKeys = React.useMemo(() => new Set(calendarDays.map((day) => day.key)), [calendarDays]);

  React.useEffect(() => {
    if (storageMode !== "local") return;

    const localPlan = readTrackingPlanFromLocal(routine.id);
    if (!localPlan) return;

    const timeout = window.setTimeout(() => {
      setPlanId(localPlan.id || "");
      setCompletedDates(localPlan.completed_dates || []);
      setWorkoutLogs(normalizeWorkoutLogs(localPlan.workout_logs || []));
      setVisibleMonth(new Date(`${routineStartDate}T00:00:00`));
      setSelectedCalendarDate(routineStartDate);
      setLogDate(routineStartDate);
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [routine.id, routineStartDate, storageMode]);

  async function saveDayProgress() {
    if (!selectedRoutineDay) return;

    const replacementLogs = selectedRoutineDay.exercises.flatMap((exercise) => {
      const draft = exerciseDrafts[exercise.key];
      if (!draft || !hasDraftValues(draft)) return [];

      const numericWeights = draft.weights
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value));

      return [
        {
          id: crypto.randomUUID(),
          date: logDate,
          routineDayKey: selectedRoutineDay.key,
          dayTitle: selectedRoutineDay.title,
          exerciseKey: exercise.key,
          exerciseName: exercise.name,
          weights: trimTrailingEmptyValues(draft.weights),
          reps: trimTrailingEmptyValues(draft.reps),
          averageWeight: numericWeights.length
            ? numericWeights.reduce((total, value) => total + value, 0) / numericWeights.length
            : 0,
        },
      ];
    });

    const nextLogs = workoutLogs
      .filter((log) => !(log.date === logDate && matchesDayForLog(log, selectedRoutineDay)))
      .concat(replacementLogs)
      .sort(compareLogs);
    const nextCompleted = completedDates.includes(logDate) ? completedDates : [...completedDates, logDate].sort();
    const snapshot = buildPlanSnapshot({
      planId,
      routine,
      durationMonths: trackingDurationMonths,
      startDate: routineStartDate,
      completedDates: nextCompleted,
      workoutLogs: nextLogs,
    });

    setCompletedDates(nextCompleted);
    setWorkoutLogs(nextLogs);
    setSelectedCalendarDate(logDate);

    const saved = await persistPlan(snapshot);
    if (!saved) return;

    setStatus(
      storageMode === "local"
        ? "Progreso del dia guardado en este dispositivo."
        : `Progreso del ${formatLongDate(logDate)} guardado.`,
    );
    celebrate();
  }

  async function persistPlan(snapshot: TrackingPlan) {
    setSaving(true);
    setStatus("");
    setError("");

    try {
      if (storageMode === "local") {
        writeTrackingPlanToLocal(routine.id, snapshot);
        setPlanId(snapshot.id);
        return true;
      }

      const remoteId = await saveTrackingPlanToSupabase(snapshot);
      setPlanId(remoteId);
      return true;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "No se pudo guardar el seguimiento.";

      if (isTrackingTableMissing(message)) {
        writeTrackingPlanToLocal(routine.id, snapshot);
        setStorageMode("local");
        setPlanId(snapshot.id);
        return true;
      }

      setError(message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveTrackingPlanToSupabase(snapshot: TrackingPlan) {
    const supabase = createSupabaseBrowserClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error("No hay sesion activa.");
    }

    if (!planId) {
      const { data, error: insertError } = await supabase
        .from("tracking_plans")
        .insert({
          user_id: user.id,
          routine_id: snapshot.routine_id,
          routine_name: snapshot.routine_name,
          duration_months: snapshot.duration_months,
          start_date: snapshot.start_date,
          completed_dates: snapshot.completed_dates,
          workout_logs: snapshot.workout_logs,
        })
        .select("id")
        .single();

      if (insertError) throw new Error(insertError.message);
      return data.id as string;
    }

    const { error: updateError } = await supabase
      .from("tracking_plans")
      .update({
        duration_months: snapshot.duration_months,
        start_date: snapshot.start_date,
        completed_dates: snapshot.completed_dates,
        workout_logs: snapshot.workout_logs,
        updated_at: new Date().toISOString(),
      })
      .eq("id", planId);

    if (updateError) throw new Error(updateError.message);
    return planId;
  }

  async function selectAndMarkDate(date: string) {
    const alreadyCompleted = completedDates.includes(date);
    setSelectedCalendarDate(date);
    setLogDate(date);
    openProgressSection();

    if (!alreadyCompleted) {
      const nextCompleted = [...completedDates, date].sort();
      const snapshot = buildPlanSnapshot({
        planId,
        routine,
        durationMonths: trackingDurationMonths,
        startDate: routineStartDate,
        completedDates: nextCompleted,
        workoutLogs,
      });

      setCompletedDates(nextCompleted);
      const saved = await persistPlan(snapshot);
      if (saved) {
        setStatus(storageMode === "local" ? "Dia marcado en este dispositivo." : "Dia marcado en el calendario.");
        celebrate();
      }
    }

    snapToProgress();
  }

  function moveVisibleMonth(direction: number) {
    setVisibleMonth((current) => {
      const next = new Date(current);
      next.setMonth(next.getMonth() + direction);
      return next;
    });
    setCalendarAnimationKey((current) => current + 1);
  }

  function updateDraftValue(exerciseKey: string, field: "weights" | "reps", index: number, value: string) {
    setDraftState((current) => {
      const sourceDrafts = current.key === draftStateKey ? current.drafts : exerciseDrafts;
      const currentDraft = sourceDrafts[exerciseKey] || {
        weights: [],
        reps: [],
      };

      return {
        key: draftStateKey,
        drafts: {
          ...sourceDrafts,
          [exerciseKey]: {
            ...currentDraft,
            [field]: updateIndex(currentDraft[field], index, value),
          },
        },
      };
    });
  }

  function openProgressSection() {
    setOpenSections((current) => (current.includes("progress") ? current : [...current, "progress"]));
  }

  function snapToProgress() {
    window.setTimeout(() => {
      progressRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function snapToCalendar() {
    window.setTimeout(() => {
      calendarRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
  }

  function celebrate() {
    setShowConfetti(true);
    window.setTimeout(() => setShowConfetti(false), 1200);
  }

  function sectionValue(section: string) {
    return openSections.includes(section) ? [section] : [];
  }

  function updateSection(section: string, value: string[]) {
    const shouldOpen = value.includes(section);
    setOpenSections((current) =>
      shouldOpen ? Array.from(new Set([...current, section])) : current.filter((item) => item !== section),
    );

    if (section === "calendar" && shouldOpen) {
      snapToCalendar();
    }
  }

  return (
    <>
      <Card>
        <CardContent className="grid gap-4 p-6 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-muted/20 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Inicio</p>
            <p className="mt-2 text-sm font-semibold">{formatLongDate(routineStartDate)}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Fin</p>
            <p className="mt-2 text-sm font-semibold">{formatLongDate(routineEndDate)}</p>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 p-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Duracion</p>
            <p className="mt-2 text-sm font-semibold">
              {trackingDurationMonths} {trackingDurationMonths === 1 ? "mes" : "meses"}
            </p>
          </div>
        </CardContent>
      </Card>

      <div ref={calendarRef}>
        <Card>
          <Accordion type="multiple" value={sectionValue("calendar")} onValueChange={(value) => updateSection("calendar", value)}>
            <AccordionItem value="calendar" className="border-b-0">
              <AccordionTrigger className="cursor-pointer rounded-t-lg px-4 py-5 hover:bg-accent/35 sm:px-6">
                <div className="min-w-0 text-left">
                  <CardTitle>Calendario de cumplimiento</CardTitle>
                  <CardDescription className="mt-2">
                    {completedDates.length} de {calendarDays.length} dias marcados · {Math.round((completedDates.length / Math.max(calendarDays.length, 1)) * 100)}%
                  </CardDescription>
                  <p className="mt-3 text-base font-semibold text-foreground sm:text-lg">{formatMonthTitle(visibleMonth)}</p>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-6 pt-4 sm:px-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <Button type="button" variant="outline" size="icon" onClick={() => moveVisibleMonth(-1)} aria-label="Mes anterior">
                    <ChevronLeft className="size-4" />
                  </Button>
                  <div className="min-w-32 text-center text-sm font-medium sm:min-w-40">{formatMonthTitle(visibleMonth)}</div>
                  <Button type="button" variant="outline" size="icon" onClick={() => moveVisibleMonth(1)} aria-label="Mes siguiente">
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
                <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground sm:gap-2 sm:text-xs">
                  {["Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"].map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 sm:gap-2 animate-pop-in" key={calendarAnimationKey}>
                  {visibleMonthDays.map((day, index) => {
                    if (!day) {
                      return <span className="aspect-square rounded-md border border-transparent" key={`empty-month-${index}`} />;
                    }

                    const enabled = calendarDayKeys.has(day.key);
                    const completed = completedDates.includes(day.key);
                    const selected = selectedCalendarDate === day.key;
                    const hasLogs = workoutLogs.some((log) => log.date === day.key);
                    const isToday = day.key === todayKey();

                    return (
                      <button
                        className={cn(
                          "relative flex aspect-square min-h-[4.75rem] cursor-pointer flex-col items-start justify-between rounded-md border border-border p-1.5 text-left text-[10px] transition hover:bg-accent sm:min-h-24 sm:p-2 sm:text-xs",
                          !enabled && "cursor-not-allowed border-dashed opacity-35 hover:bg-transparent",
                          selected && "ring-2 ring-ring",
                          isToday && "border-primary",
                          completed && "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700",
                        )}
                        type="button"
                        onClick={() => {
                          if (!enabled) return;
                          selectAndMarkDate(day.key);
                        }}
                        key={day.key}
                        disabled={!enabled}
                        title={enabled ? "Ir al progreso de este dia" : "Fuera del periodo objetivo de la rutina"}
                      >
                        <span className="font-medium">{day.weekday}</span>
                        <span className="text-base font-semibold leading-none sm:text-lg">{day.day}</span>
                        {completed ? (
                          <span className="line-clamp-2 text-[9px] leading-tight sm:text-[10px]">
                            {getDayTitleForDate(day.key, workoutLogs, allExercises)}
                          </span>
                        ) : hasLogs ? (
                          <span className="rounded-sm bg-muted px-1 py-0.5 text-[9px] text-muted-foreground sm:px-1.5">
                            Progreso
                          </span>
                        ) : null}
                        {completed ? <Check className="absolute right-1.5 top-1.5 size-3 sm:right-2 sm:top-2" /> : null}
                        {isToday ? <span className="absolute bottom-1.5 right-1.5 text-[9px] font-semibold sm:bottom-2 sm:right-2">Hoy</span> : null}
                      </button>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>
      </div>

      {showConfetti ? <Confetti /> : null}

      <div ref={progressRef}>
        <Card>
          <Accordion type="multiple" value={sectionValue("progress")} onValueChange={(value) => updateSection("progress", value)}>
            <AccordionItem value="progress" className="border-b-0">
              <AccordionTrigger className="cursor-pointer rounded-t-lg px-6 py-5 hover:bg-accent/35">
                <div className="text-left">
                  <CardTitle>Progreso por ejercicio</CardTitle>
                  <CardDescription className="mt-2">
                    {routine.name} · {formatLongDate(logDate)}
                  </CardDescription>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-6 px-6 pb-6 pt-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  <Label className="block">
                    Fecha
                    <DatePicker
                      value={logDate}
                      onChange={(value) => {
                        setLogDate(value);
                        setSelectedCalendarDate(value);
                      }}
                    />
                  </Label>
                  <Label className="block">
                    Dia de la rutina
                    <Select value={resolvedRoutineDayKey} onValueChange={setSelectedRoutineDayKey}>
                      <SelectTrigger className="mt-2">
                        <SelectValue placeholder="Selecciona el dia realizado" />
                      </SelectTrigger>
                      <SelectContent>
                        {dayOptions.map((day) => (
                          <SelectItem value={day.key} key={day.key}>
                            Dia {day.number} · {day.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Label>
                </div>

                {selectedDateLogs.length ? (
                  <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
                    <p className="font-medium">Registros del dia seleccionado</p>
                    <div className="mt-2 grid gap-2">
                      {summarizeLogsByDay(selectedDateLogs).map((summary) => (
                        <p className="text-muted-foreground" key={summary.dayTitle}>
                          {summary.dayTitle}: {summary.count} ejercicios registrados
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}

                {selectedRoutineDay ? (
                  <Accordion
                    type="single"
                    collapsible
                    key={`${selectedRoutineDay.key}-${logDate}`}
                    defaultValue={firstExerciseKey}
                    className="space-y-3"
                  >
                    {selectedRoutineDay.exercises.map((exercise) => (
                      <AccordionItem
                        value={exercise.key}
                        key={exercise.key}
                        className="overflow-hidden rounded-lg border border-border last:border-b"
                      >
                        <AccordionTrigger className="rounded-none px-4 hover:bg-accent/35">
                          <div className="min-w-0 text-left">
                            <p className="truncate font-medium">{exercise.name}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {exercise.sets} series · {exercise.repetitions || "-"} reps{exercise.rir ? ` · RIR ${exercise.rir}` : ""}
                            </p>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-4 px-4 pt-4">
                          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {Array.from({ length: exercise.sets }, (_, index) => (
                              <div className="rounded-md border border-border p-3" key={`${exercise.key}-${index}`}>
                                <p className="text-sm font-medium">Serie {index + 1}</p>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                  <Label className="block">
                                    Peso
                                    <Input
                                      className="mt-2"
                                      type="number"
                                      min={0}
                                      step="0.5"
                                      value={exerciseDrafts[exercise.key]?.weights[index] || ""}
                                      onChange={(event) =>
                                        updateDraftValue(exercise.key, "weights", index, event.target.value)
                                      }
                                    />
                                  </Label>
                                  <Label className="block">
                                    Reps
                                    <Input
                                      className="mt-2"
                                      type="number"
                                      min={0}
                                      value={exerciseDrafts[exercise.key]?.reps[index] || ""}
                                      onChange={(event) =>
                                        updateDraftValue(exercise.key, "reps", index, event.target.value)
                                      }
                                    />
                                  </Label>
                                </div>
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                ) : (
                  <div className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
                    La rutina no tiene dias configurados para registrar progreso.
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <Button type="button" onClick={saveDayProgress} disabled={!selectedRoutineDay || saving}>
                    <Save className="size-4" />
                    {saving ? "Guardando..." : storageMode === "local" ? "Guardar dia en este dispositivo" : "Guardar progreso del dia"}
                  </Button>
                </div>
                {status ? <p className="text-sm text-emerald-700 dark:text-emerald-400">{status}</p> : null}
                {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}

                {selectedRoutineDay?.exercises.length ? (
                  <div className="space-y-4">
                    <Label className="block max-w-xl">
                      Ver grafica de ejercicio
                      <Select value={resolvedChartExerciseKey} onValueChange={setChartExerciseKey}>
                        <SelectTrigger className="mt-2">
                          <SelectValue placeholder="Selecciona ejercicio" />
                        </SelectTrigger>
                        <SelectContent>
                          {selectedRoutineDay.exercises.map((exercise) => (
                            <SelectItem value={exercise.key} key={exercise.key}>
                              {exercise.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Label>
                    <ProgressChart logs={chartLogs} />
                  </div>
                ) : null}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </Card>
      </div>
    </>
  );
}

function ProgressChart({ logs }: { logs: WorkoutLog[] }) {
  if (logs.length < 2) {
    return (
      <div className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
        Anade al menos dos registros del mismo ejercicio para ver la grafica de progreso.
      </div>
    );
  }

  const values = logs.map((log) => log.averageWeight);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  const points = logs.map((log, index) => {
    const x = 24 + (index / Math.max(logs.length - 1, 1)) * 552;
    const y = 176 - ((log.averageWeight - min) / range) * 136;
    return { x, y, log };
  });
  const path = points.map((point) => `${point.x},${point.y}`).join(" ");
  const delta = logs[logs.length - 1].averageWeight - logs[0].averageWeight;

  return (
    <div className="rounded-lg border border-border p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Tendencia de peso medio</p>
          <p className={cn("mt-1 text-sm", delta >= 0 ? "text-emerald-600" : "text-red-600")}>
            {delta >= 0 ? "+" : ""}
            {delta.toFixed(1)} kg desde el primer registro
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <svg className="h-56 min-w-[600px] overflow-visible" viewBox="0 0 600 220" role="img" aria-label="Grafica de progreso">
          <line x1="24" y1="176" x2="576" y2="176" stroke="currentColor" className="text-border" />
          <polyline fill="none" stroke="currentColor" strokeWidth="3" points={path} className="text-foreground" />
          {points.map((point) => (
            <g key={`${point.log.date}-${point.x}`}>
              <circle cx={point.x} cy={point.y} r="5" fill="currentColor" className="text-primary" />
              <text x={point.x} y={point.y - 10} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                {point.log.averageWeight.toFixed(1)}
              </text>
              <text x={point.x} y="204" textAnchor="middle" className="fill-muted-foreground text-[10px]">
                {formatShortDate(point.log.date)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

function DatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [viewDate, setViewDate] = React.useState(() => new Date(`${value}T00:00:00`));
  const days = React.useMemo(() => buildMonthDays(viewDate), [viewDate]);

  function moveMonth(direction: number) {
    setViewDate((current) => {
      const next = new Date(current);
      next.setMonth(next.getMonth() + direction);
      return next;
    });
  }

  return (
    <div className="relative mt-2">
      <Button
        type="button"
        variant="outline"
        className="w-full justify-start text-left font-normal"
        onClick={() => {
          setViewDate(new Date(`${value}T00:00:00`));
          setOpen((current) => !current);
        }}
      >
        <CalendarDays className="size-4" />
        {formatLongDate(value)}
      </Button>
      {open ? (
        <div className="absolute z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-md border border-border bg-card p-3 text-card-foreground shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <Button type="button" variant="ghost" size="icon" onClick={() => moveMonth(-1)} aria-label="Mes anterior">
              <ChevronLeft className="size-4" />
            </Button>
            <p className="text-sm font-medium">
              {viewDate.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}
            </p>
            <Button type="button" variant="ghost" size="icon" onClick={() => moveMonth(1)} aria-label="Mes siguiente">
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {["L", "M", "X", "J", "V", "S", "D"].map((day) => (
              <span className="py-1" key={day}>
                {day}
              </span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {days.map((day, index) =>
              day ? (
                <button
                  className={cn(
                    "flex size-9 cursor-pointer items-center justify-center rounded-md text-sm transition-colors hover:bg-accent",
                    day.key === value && "bg-primary text-primary-foreground hover:bg-primary/90",
                  )}
                  type="button"
                  onClick={() => {
                    onChange(day.key);
                    setOpen(false);
                  }}
                  key={day.key}
                >
                  {day.date.getDate()}
                </button>
              ) : (
                <span key={`empty-${index}`} />
              ),
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 34 }, (_, index) => (
        <span
          className="absolute top-0 h-2 w-1 animate-confetti rounded-sm"
          style={{
            left: `${(index * 29) % 100}%`,
            animationDelay: `${(index % 8) * 0.055}s`,
            backgroundColor: ["#16a34a", "#2563eb", "#f59e0b", "#e11d48", "#7c3aed"][index % 5],
          }}
          key={index}
        />
      ))}
    </div>
  );
}

function buildRoutineDayOptions(routine?: Routine) {
  if (!routine) return [];

  return (routine.days || []).map((day, dayIndex) => {
    const dayKey = day.id || `day-${dayIndex + 1}`;
    const dayNumber = day.number || dayIndex + 1;
    const dayTitle = day.title || `Dia ${dayNumber}`;

    return {
      key: dayKey,
      number: dayNumber,
      title: dayTitle,
      exercises: (day.exercises || []).map((exercise, exerciseIndex) => ({
        key: `${dayKey}-${exerciseIndex}-${exercise.name || "ejercicio"}`,
        name: exercise.name || "Sin nombre",
        sets: exercise.sets || exercise.setTargets?.length || 1,
        repetitions: exercise.repetitions || "",
        rir: exercise.rir || "",
        dayKey,
        dayTitle,
        label: `Dia ${dayNumber} · ${dayTitle} · ${exercise.name || "Sin nombre"}`,
      })),
    };
  });
}

function buildExerciseDrafts(exercises: ExerciseOption[], logs: WorkoutLog[], date: string, routineDayKey: string) {
  return Object.fromEntries(
    exercises.map((exercise) => {
      const existingLog = logs.find(
        (log) => log.date === date && log.exerciseKey === exercise.key && getLogRoutineDayKey(log) === routineDayKey,
      );
      const length = exercise.sets;
      return [
        exercise.key,
        {
          weights: fillArray(existingLog?.weights || [], length),
          reps: fillArray(existingLog?.reps || [], length),
        },
      ];
    }),
  );
}

function buildDraftStateKey(routineDayKey: string, date: string, logs: WorkoutLog[]) {
  const relevantLogs = logs
    .filter((log) => log.date === date && getLogRoutineDayKey(log) === routineDayKey)
    .map((log) => `${log.id}:${log.exerciseKey}:${log.averageWeight}`)
    .join("|");

  return `${routineDayKey}:${date}:${relevantLogs}`;
}

function buildPlanSnapshot({
  planId,
  routine,
  durationMonths,
  startDate,
  completedDates,
  workoutLogs,
}: {
  planId: string;
  routine: Routine;
  durationMonths: number;
  startDate: string;
  completedDates: string[];
  workoutLogs: WorkoutLog[];
}) {
  return {
    id: planId || crypto.randomUUID(),
    routine_id: routine.id,
    routine_name: routine.name,
    duration_months: durationMonths,
    start_date: startDate,
    completed_dates: completedDates,
    workout_logs: normalizeWorkoutLogs(workoutLogs),
  };
}

function getDayTitleForDate(date: string, logs: WorkoutLog[], exercises: ExerciseOption[]) {
  const log = logs.find((item) => item.date === date);
  if (!log) return "Entrenado";

  return log.dayTitle || exercises.find((exercise) => exercise.key === log.exerciseKey)?.dayTitle || "Entrenado";
}

function summarizeLogsByDay(logs: WorkoutLog[]) {
  const grouped = new Map<string, number>();

  logs.forEach((log) => {
    const dayTitle = log.dayTitle || "Entrenamiento";
    grouped.set(dayTitle, (grouped.get(dayTitle) || 0) + 1);
  });

  return Array.from(grouped.entries()).map(([dayTitle, count]) => ({ dayTitle, count }));
}

function matchesDayForLog(log: WorkoutLog, day: RoutineDayOption) {
  return getLogRoutineDayKey(log) === day.key || log.dayTitle === day.title || day.exercises.some((exercise) => exercise.key === log.exerciseKey);
}

function getLogRoutineDayKey(log: WorkoutLog) {
  return log.routineDayKey || "";
}

function normalizeWorkoutLogs(logs: WorkoutLog[]) {
  return logs.map((log) => ({
    ...log,
    routineDayKey: log.routineDayKey || "",
    weights: log.weights || [],
    reps: log.reps || [],
  }));
}

function hasDraftValues(draft: ExerciseDraftValues) {
  return [...draft.weights, ...draft.reps].some((value) => value.trim() !== "");
}

function trimTrailingEmptyValues(values: string[]) {
  const copy = [...values];
  while (copy.length > 0 && copy[copy.length - 1]?.trim() === "") {
    copy.pop();
  }
  return copy;
}

function fillArray(values: string[], length: number) {
  return Array.from({ length }, (_, index) => values[index] || "");
}

function compareLogs(a: WorkoutLog, b: WorkoutLog) {
  return a.date.localeCompare(b.date) || a.exerciseName.localeCompare(b.exerciseName);
}

function buildCalendarDays(startDate: string, durationMonths: number) {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + durationMonths);
  const days: { key: string; day: number; weekday: string }[] = [];

  for (const cursor = new Date(start); cursor < end; cursor.setDate(cursor.getDate() + 1)) {
    days.push({
      key: toDateKey(cursor),
      day: cursor.getDate(),
      weekday: cursor.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", ""),
    });
  }

  return days;
}

function buildMonthDays(viewDate: Date) {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const first = new Date(year, month, 1);
  const firstWeekday = (first.getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const days: ({ key: string; date: Date; day: number; weekday: string } | null)[] = Array.from(
    { length: firstWeekday },
    () => null,
  );

  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(year, month, day);
    days.push({
      key: toDateKey(date),
      date,
      day,
      weekday: date.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", ""),
    });
  }

  return days;
}

function updateIndex(values: string[], index: number, value: string) {
  const copy = [...values];
  copy[index] = value;
  return copy;
}

function readTrackingPlanFromLocal(routineId: string) {
  if (typeof window === "undefined") return null;

  const raw = window.localStorage.getItem(getTrackingStorageKey(routineId));
  if (!raw) return null;

  try {
    return JSON.parse(raw) as TrackingPlan;
  } catch {
    return null;
  }
}

function writeTrackingPlanToLocal(routineId: string, plan: TrackingPlan) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(getTrackingStorageKey(routineId), JSON.stringify(plan));
}

function getTrackingStorageKey(routineId: string) {
  return `tracking-plan:${routineId}`;
}

function isTrackingTableMissing(message?: string) {
  return String(message || "").includes("public.tracking_plans");
}

function todayKey() {
  return toDateKey(new Date());
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addMonthsToDateKey(value: string, months: number) {
  const date = new Date(`${value}T00:00:00`);
  date.setMonth(date.getMonth() + months);
  return toDateKey(date);
}

function formatShortDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" });
}

function formatLongDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("es-ES", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatMonthTitle(value: Date) {
  const month = value.toLocaleDateString("es-ES", { month: "long" });
  const formattedMonth = month.charAt(0).toUpperCase() + month.slice(1);
  return `${formattedMonth} de ${value.getFullYear()}`;
}
