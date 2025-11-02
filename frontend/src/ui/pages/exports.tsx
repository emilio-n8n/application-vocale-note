import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { useCreateExport, useExports } from "../../hooks/use-exports";
import { useSessions } from "../../hooks/use-sessions";
import { Button } from "../components/button";
import { Card, CardDescription, CardHeader, CardTitle } from "../components/card";
import { PageHeader } from "../components/page-header";

function formatDate(iso: string) {
  const date = new Date(iso);
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

export function ExportsPage() {
  const { data: exports = [], isLoading: exportsLoading } = useExports();
  const { data: sessions = [], isLoading: sessionsLoading } = useSessions();
  const createExport = useCreateExport();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [exportType, setExportType] = useState<"pdf" | "csv">("pdf");

  const recentSessions = useMemo(() => sessions.slice(0, 10), [sessions]);

  const handleGenerateExport = async () => {
    if (!selectedSessionId) {
      alert("Sélectionnez une session avant de générer l'export.");
      return;
    }

    try {
      await createExport.mutateAsync({
        session_id: selectedSessionId,
        export_type: exportType,
        include_transcript: true,
      });
      alert("Export généré avec succès !");
    } catch (err) {
      console.error("Export generation error", err);
      alert("Erreur lors de la génération de l'export.");
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Exports & Historique"
        description="Consultez vos séances passées et générez des exports PDF ou CSV pour vos rapports pédagogiques."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader className="items-start">
            <div>
              <CardTitle>Générer un export</CardTitle>
              <CardDescription>Choisissez une session et le format souhaité pour créer votre document.</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Session</label>
              <select
                value={selectedSessionId ?? ""}
                onChange={(event) => setSelectedSessionId(event.target.value || null)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
              >
                <option value="">Sélectionner une session…</option>
                {recentSessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.session_date ? formatDate(session.session_date) : session.id} - {session.sport ?? "Sport non défini"}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Format</label>
              <div className="flex gap-3">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportType"
                    value="pdf"
                    checked={exportType === "pdf"}
                    onChange={() => setExportType("pdf")}
                    className="h-4 w-4 border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-gray-700">PDF</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportType"
                    value="csv"
                    checked={exportType === "csv"}
                    onChange={() => setExportType("csv")}
                    className="h-4 w-4 border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-gray-700">CSV</span>
                </label>
              </div>
            </div>

            <Button
              onClick={handleGenerateExport}
              disabled={!selectedSessionId || createExport.isPending}
              isLoading={createExport.isPending}
            >
              Générer l'export
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader className="items-start">
            <div>
              <CardTitle>Exports récents</CardTitle>
              <CardDescription>Téléchargez ou consultez vos exports générés précédemment.</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-2">
            {exportsLoading ? (
              <p className="text-sm text-gray-500">Chargement des exports…</p>
            ) : exports.length === 0 ? (
              <p className="rounded-md bg-gray-50 p-4 text-sm text-gray-600">Aucun export généré pour le moment.</p>
            ) : (
              <ul className="space-y-2">
                {exports.slice(0, 5).map((exportItem) => (
                  <li key={exportItem.id} className="rounded-md border border-gray-200 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          Export {exportItem.export_type.toUpperCase()}
                        </p>
                        <p className="text-xs text-gray-500">
                          Créé le {formatDate(exportItem.created_at)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        asChild
                      >
                        <a href={exportItem.file_url} target="_blank" rel="noopener noreferrer">
                          Télécharger
                        </a>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <Card className="space-y-4">
        <CardHeader className="items-start">
          <div>
            <CardTitle>Historique des séances</CardTitle>
            <CardDescription>Retrouvez toutes vos sessions passées avec résumés et transcriptions.</CardDescription>
          </div>
        </CardHeader>
        <div className="space-y-2">
          {sessionsLoading ? (
            <p className="text-sm text-gray-500">Chargement de l'historique…</p>
          ) : sessions.length === 0 ? (
            <p className="rounded-md bg-gray-50 p-4 text-sm text-gray-600">Aucune session enregistrée.</p>
          ) : (
            <ul className="space-y-3">
              {sessions.map((session) => (
                <li key={session.id} className="rounded-md border border-gray-200 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <p className="text-sm font-semibold text-gray-900">
                          {session.session_date ? formatDate(session.session_date) : "Date inconnue"}
                        </p>
                        <span className="rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700">
                          {session.sport ?? "Sport"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        {session.start_time ? `Début: ${new Date(session.start_time).toLocaleTimeString("fr-FR")}` : ""}
                        {session.end_time ? ` • Fin: ${new Date(session.end_time).toLocaleTimeString("fr-FR")}` : ""}
                      </p>
                      {session.session_summary ? (
                        <p className="mt-2 text-sm text-gray-700">{session.session_summary}</p>
                      ) : null}
                    </div>
                    <Button variant="ghost" size="sm" asChild>
                      <Link to={`/sessions/${session.id}`}>Voir détails</Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
