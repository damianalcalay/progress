"use client";

import * as React from "react";
import { CalendarDays, Eye, EyeOff, ListChecks } from "lucide-react";
import { RoutineActions } from "@/components/dashboard/routine-actions";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export type SavedRoutine = {
  id: string;
  name: string;
  days: RoutineDay[];
  created_at: string;
  tracking_duration_months?: number;
  tracking_start_date?: string;
};

type RoutineDay = {
  number?: number;
  title?: string;
  exercises?: RoutineExercise[];
};

type RoutineExercise = {
  name?: string;
  sets?: number;
  repetitions?: string;
  rir?: string;
  equipment?: string;
  equipmentOther?: string;
  unilateral?: boolean;
  setTargets?: { weight?: string; reps?: string }[];
};

type RoutinesViewMode = "data" | "calendar";

export function RoutinesView({ routines }: { routines: SavedRoutine[] }) {
  const [view, setView] = React.useState<RoutinesViewMode>("data");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={view === "data" ? "default" : "outline"} size="sm" onClick={() => setView("data")}>
          <ListChecks className="size-4" />
          Datos
        </Button>
        <Button type="button" variant={view === "calendar" ? "default" : "outline"} size="sm" onClick={() => setView("calendar")}>
          <CalendarDays className="size-4" />
          Calendario
        </Button>
      </div>

      {view === "data" ? <StructuredRoutines routines={routines} /> : <CalendarRoutines routines={routines} />}
    </div>
  );
}

function StructuredRoutines({ routines }: { routines: SavedRoutine[] }) {
  return (
    <Accordion type="multiple" className="space-y-4">
      {routines.map((routine) => (
        <Card key={routine.id}>
          <CardHeader className="gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle>{routine.name}</CardTitle>
              <CardDescription className="mt-2">
                {routine.days?.length || 0} días · guardada el {new Date(routine.created_at).toLocaleDateString("es-ES")}
              </CardDescription>
            </div>
            <RoutineActions routine={routine} />
          </CardHeader>
          <CardContent>
            <AccordionItem value={routine.id} className="mb-2 overflow-hidden rounded-md border border-border last:border-b">
              <AccordionTrigger className="rounded-none px-4 hover:bg-accent/35">
                <span className="decoration-muted-foreground underline-offset-4 transition-colors duration-200 ease-out group-hover:underline">
                  Ver rutina completa
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-5 px-4 pt-4">
                {routine.days?.map((day, dayIndex) => (
                  <section
                    className="space-y-3 border-b border-border pb-5 last:border-b-0 last:pb-0"
                    key={`${routine.id}-${dayIndex}`}
                  >
                    <h2 className="font-semibold">
                      Día {day.number || dayIndex + 1} - {day.title || "Sin título"}
                    </h2>
                    <div className="grid gap-3 md:grid-cols-2">
                      {day.exercises?.map((exercise, exerciseIndex) => (
                        <div className="rounded-md border border-border p-4 text-sm" key={`${routine.id}-${dayIndex}-${exerciseIndex}`}>
                          <p className="font-medium">
                            Ejercicio {exerciseIndex + 1}: {exercise.name || "Sin nombre"}
                          </p>
                          <p className="mt-1 text-muted-foreground">
                            {exercise.sets || 0} series · {exercise.repetitions || "-"} reps · RIR {exercise.rir || "-"}
                          </p>
                          <ExerciseTraits exercise={exercise} />
                          {exercise.setTargets?.length ? (
                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                              {exercise.setTargets.map((set, setIndex) => (
                                <p className="rounded-md bg-muted px-3 py-2 text-xs" key={`${routine.id}-${dayIndex}-${exerciseIndex}-${setIndex}`}>
                                  Serie {setIndex + 1}: {set.weight || "-"} kg · {set.reps || "-"} reps
                                </p>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </AccordionContent>
            </AccordionItem>
          </CardContent>
        </Card>
      ))}
    </Accordion>
  );
}

function CalendarRoutines({ routines }: { routines: SavedRoutine[] }) {
  const [collapsedDays, setCollapsedDays] = React.useState<string[]>([]);

  function toggleDay(key: string) {
    setCollapsedDays((current) =>
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key],
    );
  }

  return (
    <section className="grid gap-4">
      {routines.map((routine) => (
        <Card key={routine.id}>
          <CardHeader className="gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle>{routine.name}</CardTitle>
              <CardDescription className="mt-2">Vista por días de entrenamiento</CardDescription>
            </div>
            <RoutineActions routine={routine} />
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible>
              <AccordionItem value={routine.id} className="mb-2 overflow-hidden rounded-md border border-border last:border-b">
                <AccordionTrigger className="rounded-none px-4 hover:bg-accent/35">
                  <span className="decoration-muted-foreground underline-offset-4 transition-colors duration-200 ease-out group-hover:underline">
                    Ver calendario de rutina
                  </span>
                </AccordionTrigger>
                <AccordionContent className="px-4 pt-4">
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {routine.days?.map((day, dayIndex) => (
                      <article className="rounded-lg border border-border bg-background p-4" key={`${routine.id}-calendar-${dayIndex}`}>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Día {day.number || dayIndex + 1}</p>
                            <h2 className="mt-2 text-lg font-semibold">{day.title || "Sin título"}</h2>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                              {day.exercises?.length || 0} ejercicios
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => toggleDay(`${routine.id}-${dayIndex}`)}
                            >
                              {collapsedDays.includes(`${routine.id}-${dayIndex}`) ? (
                                <>
                                  <Eye className="size-4" />
                                  Mostrar día
                                </>
                              ) : (
                                <>
                                  <EyeOff className="size-4" />
                                  Contraer día
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                        <div className={`mt-5 space-y-3 ${collapsedDays.includes(`${routine.id}-${dayIndex}`) ? "hidden" : ""}`}>
                          {day.exercises?.map((exercise, exerciseIndex) => (
                            <div className="rounded-md border border-border p-3 text-sm" key={`${routine.id}-calendar-${dayIndex}-${exerciseIndex}`}>
                              <p className="font-medium">{exercise.name || "Sin nombre"}</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {exercise.sets || 0}x{exercise.repetitions || "-"} · RIR {exercise.rir || "-"}
                              </p>
                              <ExerciseTraits exercise={exercise} />
                              {exercise.setTargets?.length ? (
                                <div className="mt-3 grid gap-2">
                                  {exercise.setTargets.map((set, setIndex) => (
                                    <div
                                      className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2 text-xs"
                                      key={`${routine.id}-calendar-${dayIndex}-${exerciseIndex}-${setIndex}`}
                                    >
                                      <span className="font-medium">Serie {setIndex + 1}</span>
                                      <span className="text-muted-foreground">
                                        {set.weight || "-"} kg · {set.reps || "-"} reps
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

function ExerciseTraits({ exercise }: { exercise: RoutineExercise }) {
  const equipment = exercise.equipment === "Otros" ? exercise.equipmentOther : exercise.equipment;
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
