import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const metrics = [
  { label: "Sesiones cargadas", value: "0" },
  { label: "CSV importados", value: "0" },
  { label: "Formularios enviados", value: "0" },
];

export default function MetricsPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <section>
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">Métricas</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Resumen de progreso</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Espacio preparado para conectar datos reales cuando definamos las tablas finales.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">{metric.label}</p>
              <p className="mt-4 text-3xl font-semibold">{metric.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle>Siguiente paso</CardTitle>
        </CardHeader>
        <CardContent>
        <p className="text-sm leading-6 text-muted-foreground">
          Aquí mostraremos peso, volumen, adherencia y evolución por ejercicio cuando guardemos las cargas de usuario en Supabase.
        </p>
        </CardContent>
      </Card>
    </div>
  );
}
