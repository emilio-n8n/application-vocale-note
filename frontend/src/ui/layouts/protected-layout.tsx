import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuthContext } from "../../providers/auth-provider";
import { useSupabase } from "../../providers/supabase-provider";
import { Button } from "../components/button";
import { Spinner } from "../components/spinner";

export function ProtectedLayout() {
  const { user, loading, signOut } = useAuthContext();
  const location = useLocation();
  const supabase = useSupabase();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <Spinner />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location }} />;
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="hidden w-64 flex-col border-r border-gray-200 bg-white p-6 md:flex">
        <div className="mb-8">
          <span className="text-lg font-semibold text-primary-600">Carnet Numérique Sport</span>
        </div>
        <nav className="space-y-2 text-sm font-medium text-gray-600">
          <a className="block rounded-md px-3 py-2 text-primary-600 hover:bg-primary-50" href="/">
            Tableau de bord
          </a>
          <a className="block rounded-md px-3 py-2 hover:bg-primary-50" href="/sessions">
            Séances en direct
          </a>
          <a className="block rounded-md px-3 py-2 hover:bg-primary-50" href="/history">
            Historique & exports
          </a>
        </nav>
        <div className="mt-auto pt-6">
          <Button variant="ghost" className="w-full justify-start" onClick={signOut}>
            Se déconnecter
          </Button>
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4">
          <div>
            <p className="text-sm text-gray-500">Bienvenue</p>
            <p className="text-base font-semibold text-gray-900">{user.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://gemini.google.com/"
              target="_blank"
              rel="noreferrer"
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              Ouvrir Gemini Live
            </a>
            <Button variant="secondary" onClick={() => supabase.auth.refreshSession()}>
              Rafraîchir session
            </Button>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
