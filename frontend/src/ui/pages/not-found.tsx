import { Link } from "react-router-dom";

import { Button } from "../components/button";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6 text-center">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary-600">Erreur 404</p>
        <h1 className="text-3xl font-bold text-gray-900">Page introuvable</h1>
        <p className="max-w-md text-gray-600">
          La ressource que vous cherchez n’existe pas ou a été déplacée. Utilisez le lien ci-dessous pour revenir au
          tableau de bord principal.
        </p>
        <Button asChild>
          <Link to="/">Retour au tableau de bord</Link>
        </Button>
      </div>
    </div>
  );
}
