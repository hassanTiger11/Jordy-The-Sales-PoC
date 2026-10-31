import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { useSession } from "./lib/session";
import { Landing } from "./pages/Landing";
import { AuthPage } from "./pages/Auth";
import { Shell } from "./components/Shell";
import { Leads } from "./pages/Leads";
import { Profile } from "./pages/Profile";
import { Communications } from "./pages/Communications";
import { CalendarPage } from "./pages/Calendar";
import { Connections } from "./pages/Connections";
import { Reports } from "./pages/Reports";
function Guard() {
  const { ready, signedIn } = useSession(),
    location = useLocation();
  if (!ready) return <div className="boot-screen">Loading your session…</div>;
  if (!signedIn)
    return (
      <Navigate to="/sign-in" state={{ from: location.pathname }} replace />
    );
  return <Outlet />;
}
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/sign-in/*" element={<AuthPage />} />
      <Route path="/sign-up/*" element={<AuthPage signup />} />
      <Route element={<Guard />}>
        <Route path="/app" element={<Shell />}>
          <Route index element={<Navigate to="leads" replace />} />
          <Route path="leads" element={<Leads />} />
          <Route path="profile" element={<Profile />} />
          <Route path="communications" element={<Communications />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="connections" element={<Connections />} />
          <Route path="reports" element={<Reports />} />
        </Route>
      </Route>
      <Route
        path="*"
        element={
          <main className="boot-screen">
            <h1>That page isn’t here.</h1>
            <a className="button primary" href="/">
              Go to Jordy
            </a>
          </main>
        }
      />
    </Routes>
  );
}
