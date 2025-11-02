import { FormEvent, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuthContext } from "../../providers/auth-provider";
import { Button } from "../components/button";

export function LoginPage() {
  const { signInWithPassword, loading } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await signInWithPassword({ email, password });
      const redirectPath = (location.state as { from?: Location })?.from?.pathname ?? "/";
      navigate(redirectPath, { replace: true });
    } catch (err) {
      console.error("Login error", err);
      setError("Identifiants invalides. Veuillez réessayer.");
      setIsSubmitting(false);
    }
  };

  const isDisabled = loading || isSubmitting;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label className="block text-left text-sm font-medium text-gray-700" htmlFor="email">
          Adresse e-mail
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
          placeholder="professeur@college.fr"
        />
      </div>

      <div className="space-y-2">
        <label className="block text-left text-sm font-medium text-gray-700" htmlFor="password">
          Mot de passe
        </label>
        <input
          id="password"
          type="password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
          placeholder="••••••••"
        />
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <Button type="submit" className="w-full" isLoading={isDisabled} disabled={isDisabled}>
        Se connecter
      </Button>

      <p className="text-center text-xs text-gray-500">
        Accès réservé aux enseignants autorisés. Contactez l’administrateur pour obtenir vos identifiants.
      </p>
    </form>
  );
}
