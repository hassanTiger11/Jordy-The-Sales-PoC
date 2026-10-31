import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Cable,
  ShieldCheck,
  Database,
  Target,
  Sparkles,
  Mail,
  CalendarDays,
  ArrowUpRight,
  Check,
  RotateCcw,
  Info,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeading, Busy, Modal } from "../components/ui";
import { useWorkspace, useAction } from "../lib/api";
import { useSession } from "../lib/session";
import { browserDemoEnabled } from "../lib/browser-demo";
export function Connections() {
  const { data } = useWorkspace(),
    { config } = useSession(),
    connect = useAction<{ url: string }>(),
    disconnect = useAction(),
    reset = useAction(),
    [confirmReset, setConfirmReset] = useState(false),
    [confirmDisconnect, setConfirmDisconnect] = useState(false),
    [params, setParams] = useSearchParams();
  useEffect(() => {
    const status = params.get("oauth");
    if (!status) return;
    if (status === "connected")
      toast.success("Google connected. Your sales desk is ready.");
    else
      toast.error(
        status === "cancelled"
          ? "Google connection was cancelled."
          : "Google connection failed. Check your OAuth settings and grant the requested permissions.",
      );
    setParams({}, { replace: true });
  }, [params, setParams]);
  if (!data) return null;
  const demo = config.mode === "demo";
  const tools = [
    {
      title: "Clerk",
      description: "Secure sign-in and an individual workspace for every user.",
      icon: ShieldCheck,
      configured: config.authConfigured,
      detail: demo
        ? "Real sign-in is deferred while demo mode is active."
        : "Session identity is checked on every protected API request.",
    },
    {
      title: "MongoDB",
      description:
        "Your company profile, prospects, drafts, and meeting records.",
      icon: Database,
      configured: config.integrations.database,
      detail: demo
        ? browserDemoEnabled
          ? "This demo stores sample data in this browser tab. Reset it below to start again."
          : "This demo uses a temporary workspace. It resets when the API restarts."
        : "Workspace records are scoped to your Clerk user ID.",
    },
    {
      title: "Apollo",
      description:
        "Search for companies and the people who make buying decisions.",
      icon: Target,
      configured: config.integrations.apollo,
      detail:
        "Uses company headquarters, industries, size, buyer roles, and seniority. Contact enrichment is optional.",
    },
    {
      title: "OpenAI",
      description:
        "Evidence-based company research and personal outreach drafts.",
      icon: Sparkles,
      configured: config.integrations.openai,
      detail:
        "Research is generated on request and cached. Lead ranking uses a deterministic fit algorithm.",
    },
  ];
  return (
    <>
      <PageHeading
        title="Your tools, working together."
        description="A familiar sales workflow, with the connections you choose."
      />
      <div className="connections-grid">
        {tools.map((t) => (
          <section className="panel connection-card" key={t.title}>
            <div className="connection-card-top">
              <span className={`tool-icon ${t.title.toLowerCase()}`}>
                <t.icon size={25} />
              </span>
              <span
                className={`badge ${t.configured && !demo ? "green" : "neutral"}`}
              >
                {t.configured
                  ? demo
                    ? "Configured · demo active"
                    : "Configured"
                  : "Setup needed"}
              </span>
            </div>
            <h2>{t.title}</h2>
            <p>{t.description}</p>
            <small>{t.detail}</small>
          </section>
        ))}
      </div>
      <section className="panel google-connection">
        <div className="google-connection-heading">
          <span className="tool-icon gmail">
            <Mail size={26} />
          </span>
          <span className="tool-icon calendar">
            <CalendarDays size={26} />
          </span>
          <div>
            <h2>Gmail & Google Calendar</h2>
            <p>
              Bring your introductions and conversations into the tools you
              already use.
            </p>
          </div>
          <span
            className={`badge ${data.googleConnected ? "green" : "neutral"}`}
          >
            {data.googleConnected ? "Connected" : "Not connected"}
          </span>
        </div>
        <div className="google-connection-body">
          <div>
            <h3>With your permission, Jordy can:</h3>
            <ul>
              <li>
                <Check size={16} />
                Create Gmail drafts and send messages you approve
              </li>
              <li>
                <Check size={16} />
                Show your recent sent emails
              </li>
              <li>
                <Check size={16} />
                Check availability and create approved calendar invitations
              </li>
            </ul>
          </div>
          <div className="google-connect-action">
            {data.googleConnected ? (
              <button
                className="button secondary"
                onClick={() => setConfirmDisconnect(true)}
              >
                <Unplug size={16} />
                Disconnect Google
              </button>
            ) : (
              <button
                className="button primary"
                disabled={
                  connect.isPending || demo || !config.integrations.google
                }
                onClick={() =>
                  connect.mutate(
                    { path: "/google/connect" },
                    {
                      onSuccess: (r) => {
                        const url = new URL(r.url);
                        if (url.origin === "https://accounts.google.com")
                          window.location.assign(r.url);
                        else
                          toast.error(
                            "Google returned an unexpected authorization URL.",
                          );
                      },
                    },
                  )
                }
              >
                {connect.isPending ? (
                  <Busy text="Opening Google…" />
                ) : (
                  <>
                    <Cable size={17} />
                    Connect your Google account
                    <ArrowUpRight size={16} />
                  </>
                )}
              </button>
            )}
            <small>
              {demo
                ? "Google connections are available in live mode."
                : !config.integrations.google
                  ? "Configure your Google OAuth client first."
                  : "You choose your account and grant access on Google."}
            </small>
          </div>
        </div>
        <div className="google-privacy">
          <ShieldCheck size={16} />
          <span>
            Google credentials are encrypted on the server. Every email and
            invitation requires your approval.
          </span>
        </div>
      </section>
      <section className="setup-note">
        <Info size={22} />
        <div>
          <h3>
            {demo ? "Ready to make it your own?" : "Your connection checklist"}
          </h3>
          <p>
            The project README includes setup steps for Clerk, MongoDB, Apollo,
            OpenAI, and Google OAuth. Add credentials in your local environment,
            set <code>DEMO_MODE=false</code>, and restart the app. Keep API
            secrets on the server.
          </p>
        </div>
      </section>
      {demo && (
        <div className="demo-reset">
          <div>
            <strong>A fresh start for your demo.</strong>
            <p>
              Restore the original sample profile, leads, draft, and meeting.
            </p>
          </div>
          <button
            className="button secondary"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw size={16} />
            Reset demo workspace
          </button>
        </div>
      )}
      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset this demo workspace?"
      >
        <div className="modal-form">
          <p>
            This removes your changes to this browser’s demo and restores the
            sample data.
          </p>
          <div className="form-footer">
            <button
              className="button secondary"
              onClick={() => setConfirmReset(false)}
            >
              Keep my changes
            </button>
            <button
              className="button primary"
              disabled={reset.isPending}
              onClick={() =>
                reset.mutate(
                  { path: "/demo/reset" },
                  {
                    onSuccess: () => {
                      setConfirmReset(false);
                      toast.success("Demo workspace reset.");
                    },
                  },
                )
              }
            >
              {reset.isPending ? <Busy /> : "Reset demo"}
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        title="Disconnect Google?"
      >
        <div className="modal-form">
          <p>
            This revokes Jordy’s access to Gmail and Calendar. Your workspace
            records stay available.
          </p>
          <div className="form-footer">
            <button
              className="button secondary"
              onClick={() => setConfirmDisconnect(false)}
            >
              Keep connected
            </button>
            <button
              className="button primary"
              disabled={disconnect.isPending}
              onClick={() =>
                disconnect.mutate(
                  { path: "/google/connect", method: "DELETE" },
                  {
                    onSuccess: () => {
                      setConfirmDisconnect(false);
                      toast.success("Google disconnected.");
                    },
                  },
                )
              }
            >
              {disconnect.isPending ? <Busy /> : "Disconnect Google"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
