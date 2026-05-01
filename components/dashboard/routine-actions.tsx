"use client";

import Link from "next/link";
import { useState } from "react";
import { Copy, Download, FileText, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type RoutineForActions = {
  id: string;
  name: string;
  days?: RoutineDay[];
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

export function RoutineActions({ routine }: { routine: RoutineForActions }) {
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function duplicateRoutine() {
    setDuplicating(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error("No hay una sesión activa para duplicar la rutina.");
      }

      const { error } = await supabase.from("routines").insert({
        user_id: user.id,
        name: `${routine.name} (copia)`,
        days: routine.days || [],
        tracking_duration_months: routine.tracking_duration_months || 3,
        tracking_start_date: routine.tracking_start_date || new Date().toISOString().slice(0, 10),
      });

      if (error) {
        throw error;
      }

      router.refresh();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "No se pudo duplicar la rutina.");
    } finally {
      setDuplicating(false);
    }
  }

  async function deleteRoutine() {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.from("routines").delete().eq("id", routine.id);

    if (error) {
      window.alert(error.message);
      return;
    }

    router.refresh();
    setConfirmOpen(false);
  }

  function exportCsv() {
    const rows = [
      [
        "rutina",
        "dia",
        "titulo_dia",
        "ejercicio",
        "series",
        "repeticiones",
        "rir",
        "serie",
        "peso_objetivo",
        "reps_objetivo",
      ],
      ...buildCsvRows(routine),
    ];

    const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugify(routine.name)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    downloadBlob(generateRoutinePdfBlob(routine), `${slugify(routine.name)}.pdf`);
  }

  async function exportDecoratedXlsx() {
    setExporting(true);

    try {
      const ExcelJS = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const response = await fetch("/templates/plantilla-personales.xlsx");

      if (!response.ok) {
        throw new Error("No se pudo cargar la plantilla de Excel.");
      }

      const template = await response.arrayBuffer();
      await workbook.xlsx.load(template);

      const sheet = workbook.getWorksheet("MICROCICLO");

      if (!sheet) {
        throw new Error("La plantilla no contiene la hoja MICROCICLO.");
      }

      const warning = fillMicrocycleSheet(sheet, routine);
      const buffer = await workbook.xlsx.writeBuffer();
      downloadBlob(
        new Blob([buffer], {
          type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        }),
        `${slugify(routine.name)}.xlsx`,
      );

      if (warning) {
        window.alert(warning);
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "No se pudo exportar la plantilla.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm">
        <Link href={`/dashboard/routines/${routine.id}/edit`} aria-label={`Editar ${routine.name}`}>
          <Pencil className="size-4" />
          Editar
        </Link>
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={duplicateRoutine} disabled={duplicating}>
        <Copy className="size-4" />
        {duplicating ? "Duplicando..." : "Duplicar"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={exportDecoratedXlsx} disabled={exporting}>
        <Download className="size-4" />
        {exporting ? "Exportando..." : "Excel"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
        <Download className="size-4" />
        CSV
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={exportPdf}>
        <FileText className="size-4" />
        PDF
      </Button>
      <Button type="button" variant="destructive" size="sm" onClick={() => setConfirmOpen(true)}>
        <Trash2 className="size-4" />
        Eliminar rutina
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Eliminar rutina"
        description={`¿Seguro que quieres borrar la rutina "${routine.name}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={deleteRoutine}
      />
    </div>
  );
}

const MICRO_BLOCKS = [
  { titleRow: 4, startRow: 6, endRow: 14 },
  { titleRow: 17, startRow: 19, endRow: 27 },
  { titleRow: 29, startRow: 31, endRow: 40 },
  { titleRow: 42, startRow: 44, endRow: 53 },
  { titleRow: 55, startRow: 57, endRow: 66 },
  { titleRow: 68, startRow: 70, endRow: 79 },
  { titleRow: 82, startRow: 84, endRow: 93 },
];

function fillMicrocycleSheet(sheet: import("exceljs").Worksheet, routine: RoutineForActions) {
  const days = routine.days || [];
  const warnings: string[] = [];

  MICRO_BLOCKS.forEach((block, blockIndex) => {
    const day = days[blockIndex];
    const dayNumber = day?.number || blockIndex + 1;
    const exercises = day?.exercises || [];
    const capacity = block.endRow - block.startRow + 1;

    sheet.getCell(`B${block.titleRow}`).value = day
      ? `${dayNumber}. ${day.title || ""}`.trim()
      : `${blockIndex + 1}.`;

    for (let rowNumber = block.startRow; rowNumber <= block.endRow; rowNumber += 1) {
      ["B", "C", "D", "E", "F", "G", "H"].forEach((column) => {
        sheet.getCell(`${column}${rowNumber}`).value = null;
      });
    }

    exercises.slice(0, capacity).forEach((exercise, exerciseIndex) => {
      const row = block.startRow + exerciseIndex;
      sheet.getCell(`B${row}`).value = exercise.name || "";
      sheet.getCell(`C${row}`).value = toNumberOrText(exercise.sets);
      sheet.getCell(`D${row}`).value = toNumberOrText(exercise.repetitions);
      sheet.getCell(`E${row}`).value = toNumberOrText(exercise.rir);
    });

    if (exercises.length > capacity) {
      warnings.push(`Día ${dayNumber}: se exportaron ${capacity} de ${exercises.length} ejercicios.`);
    }
  });

  if (days.length > MICRO_BLOCKS.length) {
    warnings.push(`La plantilla tiene ${MICRO_BLOCKS.length} bloques de día; la rutina tiene ${days.length}.`);
  }

  return warnings.length ? warnings.join("\n") : "";
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function generateRoutinePdfBlob(routine: RoutineForActions) {
  const width = 595;
  const height = 842;
  const margin = 42;
  const contentWidth = width - margin * 2;
  const pages: string[][] = [[]];
  let pageIndex = 0;
  let y = height - margin;

  const add = (line: string) => pages[pageIndex].push(line);
  const newPage = () => {
    pages.push([]);
    pageIndex += 1;
    y = height - margin;
  };
  const ensure = (space: number) => {
    if (y - space < margin) newPage();
  };
  const rect = (x: number, top: number, w: number, h: number, fill = "1 1 1", stroke = "0.82 0.82 0.78") => {
    add(`${fill} rg ${stroke} RG ${x} ${top - h} ${w} ${h} re B`);
  };
  const text = (value: string, x: number, top: number, size = 11, color = "0.08 0.08 0.08", font = "F1") => {
    add(`BT /${font} ${size} Tf ${color} rg ${x} ${top - size} Td (${pdfText(value)}) Tj ET`);
  };
  const wrap = (value: string, size: number, maxWidth: number) => {
    const words = normalizePdfText(value).split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = "";
    const maxChars = Math.max(10, Math.floor(maxWidth / (size * 0.52)));

    words.forEach((word) => {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length > maxChars && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    });

    if (line) lines.push(line);
    return lines.length ? lines : [""];
  };

  rect(margin, y, contentWidth, 104, "0.96 0.96 0.93");
  text("ARQUIMEDES TRAINING", margin + 20, y - 22, 9, "0.38 0.38 0.34", "F2");
  wrap(routine.name, 24, contentWidth - 40).slice(0, 2).forEach((line, index) => {
    text(line, margin + 20, y - 48 - index * 25, 24, "0.06 0.06 0.06", "F2");
  });
  text(`${routine.days?.length || 0} dias   |   ${countExercises(routine)} ejercicios   |   ${new Date().toLocaleDateString("es-ES")}`, margin + 20, y - 88, 10, "0.38 0.38 0.34");
  y -= 126;

  (routine.days || []).forEach((day, dayIndex) => {
    ensure(88);
    rect(margin, y, contentWidth, 42, "0.93 0.93 0.9");
    text(`DIA ${day.number || dayIndex + 1}`, margin + 16, y - 14, 9, "0.4 0.4 0.36", "F2");
    text(day.title || "Sin titulo", margin + 105, y - 15, 15, "0.08 0.08 0.08", "F2");
    y -= 56;

    const exercises = day.exercises || [];
    if (!exercises.length) {
      text("Sin ejercicios registrados.", margin + 16, y - 4, 11, "0.42 0.42 0.38");
      y -= 26;
      return;
    }

    exercises.forEach((exercise, exerciseIndex) => {
      const sets: { weight?: string; reps?: string }[] = exercise.setTargets?.length
        ? exercise.setTargets
        : Array.from({ length: exercise.sets || 1 }, () => ({}));
      const nameLines = wrap(`Ejercicio ${exerciseIndex + 1}: ${exercise.name || "Sin nombre"}`, 12, contentWidth - 34);
      const traits = [
        exercise.equipment === "Otros" ? exercise.equipmentOther : exercise.equipment,
        exercise.unilateral ? "Unilateral" : "",
      ].filter(Boolean);
      const blockHeight = 58 + nameLines.length * 13 + (traits.length ? 18 : 0) + sets.length * 18;

      ensure(blockHeight + 14);
      rect(margin, y, contentWidth, blockHeight, "1 1 1");
      let innerY = y - 15;
      nameLines.forEach((line) => {
        text(line, margin + 16, innerY, 12, "0.08 0.08 0.08", "F2");
        innerY -= 14;
      });
      text(`${exercise.sets || sets.length} series | ${exercise.repetitions || "-"} reps`, margin + 16, innerY, 10, "0.35 0.35 0.32");
      innerY -= 17;

      if (traits.length) {
        text(traits.join(" | "), margin + 16, innerY, 9, "0.38 0.38 0.34", "F2");
        innerY -= 18;
      }

      text("Serie", margin + 16, innerY, 8, "0.42 0.42 0.38", "F2");
      text("Peso objetivo", margin + 115, innerY, 8, "0.42 0.42 0.38", "F2");
      text("Reps objetivo", margin + 265, innerY, 8, "0.42 0.42 0.38", "F2");
      text("RIR", margin + 420, innerY, 8, "0.42 0.42 0.38", "F2");
      innerY -= 16;

      sets.forEach((set, setIndex) => {
        text(String(setIndex + 1), margin + 16, innerY, 10);
        text(`${set.weight || "-"} kg`, margin + 115, innerY, 10);
        text(set.reps || "-", margin + 265, innerY, 10);
        text(exercise.rir || "-", margin + 420, innerY, 10);
        innerY -= 18;
      });

      y -= blockHeight + 14;
    });
  });

  return buildPdf(pages, width, height);
}

function countExercises(routine: RoutineForActions) {
  return (routine.days || []).reduce((total, day) => total + (day.exercises?.length || 0), 0);
}

function buildCsvRows(routine: RoutineForActions) {
  return (routine.days || []).flatMap((day, dayIndex) =>
    (day.exercises || []).flatMap((exercise) => {
      const sets = exercise.setTargets?.length || exercise.sets || 1;

      return Array.from({ length: sets }, (_, setIndex) => {
        const target = exercise.setTargets?.[setIndex];

        return [
          routine.name,
          String(day.number || dayIndex + 1),
          day.title || "",
          exercise.name || "",
          String(exercise.sets || sets),
          exercise.repetitions || "",
          exercise.rir || "",
          String(setIndex + 1),
          target?.weight || "",
          target?.reps || "",
        ];
      });
    }),
  );
}

function escapeCsv(value: string) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function buildPdf(pages: string[][], width: number, height: number) {
  const objects: string[] = [];
  const pageRefs = pages.map((_, index) => 5 + index * 2);

  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageRefs.map((ref) => `${ref} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";

  pages.forEach((pageLines, index) => {
    const pageObject = 5 + index * 2;
    const contentObject = pageObject + 1;
    const stream = pageLines.join("\n");
    objects[pageObject] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObject} 0 R >>`;
    objects[contentObject] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];

  for (let index = 1; index < objects.length; index += 1) {
    offsets[index] = pdf.length;
    pdf += `${index} 0 obj\n${objects[index]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;

  for (let index = 1; index < objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

function pdfText(value: string) {
  return normalizePdfText(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function normalizePdfText(value: string) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "-");
}

function toNumberOrText(value: unknown) {
  if (value === null || value === undefined || value === "") return "";
  const numeric = Number(value);
  return Number.isFinite(numeric) && String(value).trim() !== "" ? numeric : String(value);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "rutina";
}
