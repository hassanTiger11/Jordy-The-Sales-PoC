import { NavLink, Outlet, Link, Navigate, useLocation } from "react-router-dom";
import {
  Target,
  Mail,
  CalendarDays,
  FileText,
  SlidersHorizontal,
  Cable,
  ChevronRight,
  CircleHelp,
  ArrowUpRight,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Brand } from "./ui";
import { useWorkspace } from "../lib/api";
import { useSession } from "../lib/session";
const navigation = [
  { to: "leads", name: "Matching leads", icon: Target },
  { to: "reports", name: "Research briefs", icon: FileText },
  { to: "communications", name: "Communications", icon: Mail },
  { to: "calendar", name: "Calendar", icon: CalendarDays },
];
export function Shell() {
  const { data, error, isPending, refetch } = useWorkspace(),
    { config, userControl } = useSession(),
    [collapsed, setCollapsed] = useState(false),
    location = useLocation();
  if (isPending)
    return (
      <div className="boot-screen">
        <span className="loader" />
        Preparing your workspace…
      </div>
    );
  if (error || !data)
    return (
      <main className="boot-screen">
        <h1>Your workspace couldn’t load.</h1>
        <p>{error?.message}</p>
        <button className="button primary" onClick={() => void refetch()}>
          Try again
        </button>
      </main>
    );
  if (
    !data.profile &&
    !location.pathname.endsWith("/profile") &&
    !location.pathname.endsWith("/connections")
  )
    return <Navigate to="/app/profile" replace />;
  const drafts = data.drafts.filter((d) => d.status === "draft").length;
  return (
    <div className={`app-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Link to="/" aria-label="Jordy home">
            <Brand small />
          </Link>
          <button
            className="icon-button sidebar-toggle"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </button>
        </div>
        <div className="workspace-switch">
          <span className="workspace-initial">
            {data.profile?.company.slice(0, 1) || "Y"}
          </span>
          <span className="workspace-name">
            <strong>{data.profile?.company || "Your workspace"}</strong>
            <small>
              {config.mode === "demo" ? "Demo workspace" : "Personal workspace"}
            </small>
          </span>
        </div>
        <p className="nav-label">Your sales desk</p>
        <nav aria-label="Workspace navigation">
          {navigation.map((n) => (
            <NavLink
              key={n.to}
              aria-label={n.name}
              to={`/app/${n.to}`}
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
            >
              <n.icon size={19} />
              <span>{n.name}</span>
              {n.to === "communications" && drafts > 0 && (
                <span className="nav-count">{drafts}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <p className="nav-label settings-label">Workspace</p>
        <nav aria-label="Workspace settings">
          <NavLink
            to="/app/profile"
            aria-label="Company profile"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <SlidersHorizontal size={19} />
            <span>Company profile</span>
          </NavLink>
          <NavLink
            to="/app/connections"
            aria-label="Connections"
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <Cable size={19} />
            <span>Connections</span>
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="agent-note">
            <span className="agent-note-icon">
              <Sparkles size={19} />
            </span>
            <strong>A little prep goes a long way.</strong>
            <p>
              Let Jordy research the buyer. Bring your expertise to the
              conversation.
            </p>
            <Link to="/app/reports">
              Explore research <ArrowUpRight size={14} />
            </Link>
          </div>
          <Link to="/app/connections" className="help-link">
            <CircleHelp size={17} />
            <span>Setup & connections</span>
            <ChevronRight size={14} />
          </Link>
          <div className="sidebar-user">
            {userControl}
            <span>
              <strong>{data.profile?.name || "Your account"}</strong>
              <small>{data.profile?.role || "Sales workspace"}</small>
            </span>
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <ChevronRight size={13} />
            <strong>
              {navigation.find((n) => location.pathname.endsWith(n.to))?.name ||
                (location.pathname.endsWith("profile")
                  ? "Company profile"
                  : "Connections")}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="system-status">
              <i />
              {config.mode === "demo" ? "Demo mode" : "Live workspace"}
            </span>
            <Link className="topbar-profile" to="/app/profile">
              {data.profile?.name.split(" ")[0] || "Profile"}
              <span className="mini-avatar">
                {data.profile?.name.slice(0, 1) || "J"}
              </span>
            </Link>
          </div>
        </header>
        {config.mode === "demo" && (
          <div className="demo-notice">
            You’re exploring fictional sample data. Emails and meetings are
            simulated.
            <Link to="/app/connections">
              Connect your tools <ArrowUpRight size={13} />
            </Link>
          </div>
        )}
        <main className="page-content">
          <Outlet />
        </main>
        <footer className="workspace-footer">
          <span>Jordy, your sales development partner.</span>
          <span>Research thoughtfully. Reach out personally.</span>
        </footer>
      </div>
    </div>
  );
}
