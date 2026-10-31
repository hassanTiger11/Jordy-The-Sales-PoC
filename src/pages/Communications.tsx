import { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  Mail,
  Send,
  Check,
  PencilLine,
  RefreshCw,
  ShieldCheck,
  ArrowUpRight,
  Save,
  Clock3,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useAction } from "../lib/api";
import { useSession } from "../lib/session";
import { PageHeading, Empty, Modal, Busy, CompanyMark } from "../components/ui";
import { draftEditSchema } from "../../shared/domain";
import type { Draft } from "../../shared/domain";
type GoogleMail = {
  sent: {
    id: string;
    to: string;
    subject: string;
    at: string;
    snippet: string;
  }[];
  events: unknown[];
};
export function Communications() {
  const { data } = useWorkspace(),
    [params] = useSearchParams(),
    [selectedId, setSelectedId] = useState<string | null>(params.get("draft")),
    [tab, setTab] = useState<"drafts" | "sent">("drafts"),
    sync = useAction<GoogleMail>(),
    [googleMail, setGoogleMail] = useState<GoogleMail | null>(null),
    { config } = useSession();
  if (!data) return null;
  const list = data.drafts.filter((d) =>
      tab === "sent" ? d.status === "sent" : d.status !== "sent",
    ),
    selected = list.find((d) => d.id === selectedId) || list[0];
  return (
    <>
      <PageHeading
        title="Good outreach sounds like you."
        description="Review the words, make them yours, and start a useful conversation."
        action={
          <button
            className="button secondary"
            disabled={
              sync.isPending || config.mode === "demo" || !data.googleConnected
            }
            onClick={() =>
              sync.mutate(
                { path: "/google/workspace", method: "GET" },
                {
                  onSuccess: (r) => {
                    setGoogleMail(r);
                    toast.success("Your latest Gmail activity is synced.");
                  },
                },
              )
            }
          >
            {sync.isPending ? (
              <Busy text="Syncing Gmail…" />
            ) : (
              <>
                <RefreshCw size={16} />
                Sync Gmail
              </>
            )}
          </button>
        }
      />
      <div className="communication-note">
        <ShieldCheck size={20} />
        <p>
          <strong>A personal touch goes a long way.</strong> Every introduction
          waits for your review. You choose when it’s ready to send.
        </p>
        {!data.googleConnected && config.mode === "live" && (
          <Link to="/app/connections" className="text-link">
            Connect Gmail <ArrowUpRight size={15} />
          </Link>
        )}
      </div>
      <section className="panel communications-panel">
        <div
          className="pipeline-tabs"
          role="tablist"
          aria-label="Communication views"
        >
          <button
            role="tab"
            aria-selected={tab === "drafts"}
            className={tab === "drafts" ? "active" : ""}
            onClick={() => {
              setTab("drafts");
              setSelectedId(null);
            }}
          >
            <PencilLine size={16} />
            Drafts to review{" "}
            <span>{data.drafts.filter((d) => d.status !== "sent").length}</span>
          </button>
          <button
            role="tab"
            aria-selected={tab === "sent"}
            className={tab === "sent" ? "active" : ""}
            onClick={() => {
              setTab("sent");
              setSelectedId(null);
            }}
          >
            <Send size={16} />
            Sent messages{" "}
            <span>{data.drafts.filter((d) => d.status === "sent").length}</span>
          </button>
        </div>
        {list.length ? (
          <div className="mail-workspace">
            <aside className="mail-list" aria-label="Message list">
              {list.map((d, i) => (
                <button
                  className={`mail-list-item ${selected?.id === d.id ? "active" : ""}`}
                  key={d.id}
                  onClick={() => setSelectedId(d.id)}
                >
                  <div>
                    <CompanyMark name={d.company} index={i} />
                    <span>
                      {d.status === "sent" ? (
                        <Check size={15} />
                      ) : (
                        <span className="unread-dot" />
                      )}
                    </span>
                  </div>
                  <strong>{d.company}</strong>
                  <span>{d.subject}</span>
                  <small>
                    {d.status === "draft"
                      ? "Ready for your review"
                      : d.status === "uncertain"
                        ? "Check delivery in Gmail"
                        : d.status === "sending"
                          ? "Delivery pending"
                          : new Date(
                              d.sentAt || d.createdAt,
                            ).toLocaleDateString()}
                  </small>
                </button>
              ))}
            </aside>
            {selected && (
              <DraftEditor
                key={selected.id}
                draft={selected}
                canSend={config.mode === "demo" || data.googleConnected}
                demo={config.mode === "demo"}
              />
            )}
          </div>
        ) : (
          <Empty
            title={
              tab === "drafts"
                ? "Your next introduction starts with a company."
                : "Your sent introductions will appear here."
            }
            action={
              <Link to="/app/leads" className="button primary">
                <Mail size={16} />
                Explore matching leads
              </Link>
            }
          >
            {tab === "drafts"
              ? "Open a lead and draft an introduction. Jordy will use your profile and company research to get you started."
              : "Review and approve a draft when you’re ready to reach out."}
          </Empty>
        )}
      </section>
      {googleMail && (
        <section className="panel google-mail-panel">
          <div className="panel-top">
            <h2>Recent sent mail in your Gmail</h2>
            <span className="badge neutral">Read from your account</span>
          </div>
          {googleMail.sent.length ? (
            googleMail.sent.map((m) => (
              <div className="google-mail-row" key={m.id}>
                <Send size={17} />
                <div>
                  <strong>{m.subject || "(No subject)"}</strong>
                  <span>{m.to}</span>
                </div>
                <small>{new Date(m.at).toLocaleString()}</small>
              </div>
            ))
          ) : (
            <Empty title="No sent messages found.">
              Your recent Gmail sent mail will appear after you send a message.
            </Empty>
          )}
        </section>
      )}
    </>
  );
}
function DraftEditor({
  draft,
  canSend,
  demo,
}: {
  draft: Draft;
  canSend: boolean;
  demo: boolean;
}) {
  const [to, setTo] = useState(draft.to),
    [subject, setSubject] = useState(draft.subject),
    [body, setBody] = useState(draft.body),
    [confirm, setConfirm] = useState(false),
    save = useAction(),
    send = useAction(),
    gmail = useAction();
  const editable = draft.status === "draft",
    busy = save.isPending || send.isPending || gmail.isPending;
  const getContent = () => {
    const parsed = draftEditSchema.safeParse({ to, subject, body });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return null;
    }
    return parsed.data;
  };
  const saveDraft = async () => {
    const content = getContent();
    if (!content) return false;
    try {
      await save.mutateAsync({
        path: `/drafts/${draft.id}`,
        method: "PUT",
        body: content,
      });
      return true;
    } catch {
      return false;
    }
  };
  return (
    <article className="draft-editor">
      <div className="editor-top">
        <div>
          <span
            className={`badge ${editable ? "amber" : draft.status === "sent" ? "green" : "neutral"}`}
          >
            {editable
              ? "Awaiting your approval"
              : draft.status === "sent"
                ? "Sent"
                : draft.status === "sending"
                  ? "Delivery pending"
                  : "Delivery uncertain"}
          </span>
          <span className="provider-note">
            {draft.provider === "demo"
              ? "Illustrative demo draft"
              : "Drafted with Jordy"}
          </span>
        </div>
        <Clock3 size={16} />
      </div>
      <h2>{draft.company}</h2>
      {(draft.status === "uncertain" || draft.status === "sending") && (
        <div className="info-callout amber">
          <AlertCircle size={19} />
          <p>
            Check Gmail Sent to confirm delivery. Sending is blocked to prevent
            duplicate outreach.
          </p>
        </div>
      )}
      <label htmlFor="draft-to" className="editor-field">
        To
        <input
          id="draft-to"
          type="email"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          disabled={!editable || busy}
          placeholder="Enter the buyer’s verified email"
        />
      </label>
      <label htmlFor="draft-subject" className="editor-field">
        Subject
        <input
          id="draft-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={!editable || busy}
        />
      </label>
      <label className="sr-only" htmlFor="draft-body">
        Message body
      </label>
      <textarea
        id="draft-body"
        dir="auto"
        className="message-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        disabled={!editable || busy}
      />
      {editable ? (
        <>
          <div className="editor-hint">
            <PencilLine size={15} />
            <span>
              Make it personal. Check the recipient and any company claims
              before sending.
            </span>
          </div>
          <div className="editor-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() =>
                void saveDraft().then((ok) => {
                  if (ok) toast.success("Draft saved.");
                })
              }
            >
              {save.isPending ? (
                <Busy text="Saving…" />
              ) : (
                <>
                  <Save size={15} />
                  Save edits
                </>
              )}
            </button>
            <button
              className="button secondary"
              disabled={busy || !canSend}
              onClick={() =>
                void saveDraft().then((ok) => {
                  if (ok)
                    gmail.mutate(
                      { path: `/drafts/${draft.id}/gmail` },
                      {
                        onSuccess: () =>
                          toast.success(
                            demo
                              ? "Demo Gmail draft synced."
                              : "Draft saved to Gmail.",
                          ),
                      },
                    );
                })
              }
            >
              {gmail.isPending ? <Busy text="Syncing…" /> : "Save to Gmail"}
            </button>
            <button
              className="button primary"
              disabled={busy || !canSend}
              onClick={() =>
                void saveDraft().then((ok) => {
                  if (ok) setConfirm(true);
                })
              }
            >
              <Send size={16} />
              Review & send
            </button>
          </div>
          {!canSend && (
            <p className="helper-text">
              <Link to="/app/connections">Connect Gmail</Link> to send this
              introduction or save it in Gmail.
            </p>
          )}
        </>
      ) : (
        <div className="sent-detail">
          <Check size={17} />
          <span>
            {demo
              ? "Simulated delivery"
              : "Sent from your connected Gmail account"}
            {draft.sentAt
              ? ` on ${new Date(draft.sentAt).toLocaleString()}`
              : ""}
          </span>
        </div>
      )}
      <Modal
        open={confirm}
        onClose={() => {
          if (!send.isPending) setConfirm(false);
        }}
        title={demo ? "Approve your demo introduction" : "Approve this email"}
      >
        <div className="modal-form">
          <p>
            {demo
              ? "This simulates sending an email. No message leaves the demo workspace."
              : "This sends the reviewed message from your connected Gmail account."}
          </p>
          <div className="email-review">
            <span>To: {to}</span>
            <strong>{subject}</strong>
            <p dir="auto">{body}</p>
          </div>
          <label className="approval-note">
            <ShieldCheck size={18} />
            <span>
              Approve only after checking the recipient, wording, and company
              details.
            </span>
          </label>
          <div className="form-footer">
            <button
              className="button secondary"
              disabled={send.isPending}
              onClick={() => setConfirm(false)}
            >
              Keep editing
            </button>
            <button
              className="button primary"
              disabled={send.isPending}
              onClick={() => {
                const content = getContent();
                if (content)
                  send.mutate(
                    {
                      path: `/drafts/${draft.id}/send`,
                      body: { approved: true, content },
                    },
                    {
                      onSuccess: () => {
                        setConfirm(false);
                        toast.success(
                          demo
                            ? "Demo email sent. No real message was delivered."
                            : "Email sent. Your introduction is on its way.",
                        );
                      },
                    },
                  );
              }}
            >
              {send.isPending ? (
                <Busy text="Sending…" />
              ) : (
                <>
                  <Send size={16} />
                  {demo ? "Approve demo send" : "Approve & send email"}
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </article>
  );
}
