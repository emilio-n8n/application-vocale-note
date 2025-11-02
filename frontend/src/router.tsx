import { createBrowserRouter } from "react-router-dom";

import { AuthLayout } from "./ui/layouts/auth-layout";
import { ProtectedLayout } from "./ui/layouts/protected-layout";
import { ClassesPage } from "./ui/pages/classes";
import { DashboardPage } from "./ui/pages/dashboard";
import { ExportsPage } from "./ui/pages/exports";
import { LiveSessionPage } from "./ui/pages/live-session";
import { LoginPage } from "./ui/pages/login";
import { NotFoundPage } from "./ui/pages/not-found";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <ProtectedLayout />,
    errorElement: <NotFoundPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "classes", element: <ClassesPage /> },
      { path: "sessions/new", element: <LiveSessionPage /> },
      { path: "sessions/:sessionId", element: <LiveSessionPage /> },
      { path: "exports", element: <ExportsPage /> },
    ],
  },
  {
    path: "/auth",
    element: <AuthLayout />,
    children: [{ index: true, element: <LoginPage /> }],
  },
  { path: "*", element: <NotFoundPage /> },
]);
