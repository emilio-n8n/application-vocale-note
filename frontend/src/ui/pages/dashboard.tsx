import { useMemo } from "react";

import { Button } from "../components/button";
import { Card, CardDescription, CardHeader, CardTitle } from "../components/card";
import { PageHeader } from "../components/page-header";

const sampleSessions = [
  {
    id: "session-1",
    title: "Séance d'endurance",
    date: "2024-10-04",
    sport: "Athlétisme",
    summary: "Analyse des progrès d'endurance et recommandations de récupération.",
  },
  {
    id: "session-2",
    title: "Atelier Basket",
    date: "2024-10-02",
    sport: "Basketball",
    summary: "Points forts sur la coordination offensive/defensive.",
  },
];

export function DashboardPage() {
  const stats = useMemo(() => ([
    { label: "Classes actives", value: 4 },
    { label: "Élèves suivis", value: 96 },
    { label: "Séances cette semaine", value: 8 },
    { label: "Exports générés", value: 12 },
  ]), []);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Tableau de bord"
        description="Visualisez rapidement l’activité de vos classes et accédez aux dernières séances."
        actions={(
          <Button size="sm" variant="secondary" onClick={() => console.log("new-session")}>Commencer une séance</Button>
        )}
      />

      <section>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => (
            <Card key={item.label} className="space-y-1">
              <CardHeader className="flex-col items-start gap-1">
                <CardTitle className="text-sm font-medium text-gray-500">{item.label}</CardTitle>
                <span className="text-2xl font-semibold text-gray-900">{item.value}</span>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader>
            <div>
              <CardTitle>Gemini Live</CardTitle>
              <CardDescription>
                Lancez une session en direct pour analyser les performances en temps réel.
              </CardDescription>
            </div>
            <Button size="sm">Nouvelle session</Button>
          </CardHeader>
          <div className="space-y-3 text-sm text-gray-600">
            <p>
              Utilisez votre micro pour dicter vos observations et laissez Gemini générer les notes et évaluations.
            </p>
            <p>
              Le carnet conserve automatiquement les transcriptions, recommandations et exports prêts à partager.
            </p>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader>
            <div>
              <CardTitle>Dernières séances</CardTitle>
              <CardDescription>
                Consultez les résumés récents et reprenez le suivi là où vous l’avez laissé.
              </CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-3">
            {sampleSessions.map((session) => (
              <div key={session.id} className="rounded-md border border-gray-200 p-4">
                <div className="flex items-center justify-between text-sm text-gray-500">
                  <span>{session.sport}</span>
                  <span>{session.date}</span>
                </div>
                <p className="mt-2 font-semibold text-gray-900">{session.title}</p>
                <p className="text-sm text-gray-600">{session.summary}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3 px-0 text-primary-600 hover:text-primary-700"
                >
                  Voir les détails
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
