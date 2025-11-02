import { Navigate, Outlet, useLocation } from "react-router-dom";

const logo = new URL("../../assets/logo.svg", import.meta.url).href;
import { Card, CardDescription, CardTitle } from "../components/card";
import { useAuthContext } from "../../providers/auth-provider";

export function AuthLayout() {
  const { user, loading } = useAuthContext();
  const location = useLocation();

  if (loading) {
    return null;
  }

  if (user) {
    const redirectPath = (location.state as { from?: Location })?.from?.pathname ?? "/";
    return <Navigate to={redirectPath} replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary-50 via-white to-primary-100 p-6">
      <Card className="w-full max-w-md space-y-6 shadow-lg">
        <div className="flex flex-col items-center gap-3 text-center">
          <img src={logo} alt="Carnet Numérique Sport" className="h-12 w-auto" />
          <CardTitle>Carnet Numérique Sport</CardTitle>
          <CardDescription>
            Connectez-vous pour gérer vos classes, suivre les élèves et collaborer avec Gemini Live.
          </CardDescription>
        </div>
        <Outlet />
      </Card>
    </div>
  );
}
