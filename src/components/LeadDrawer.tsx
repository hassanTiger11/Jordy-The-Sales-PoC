import { useNavigate } from "react-router-dom";
import {
  MapPin,
  Users,
  Globe,
  Sparkles,
  Mail,
  Bookmark,
  Check,
  Download,
  Info,
  UserRound,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { useAction, useWorkspace } from "../lib/api";
import { useSession } from "../lib/session";
import { Modal, CompanyMark, Score, Busy, ExternalLink } from "./ui";
import { exportReport } from "../lib/download";
import type { Draft } from "../../shared/domain";
export function LeadDrawer({
  leadId,
  onClose,
}: {
  leadId: string | null;
  onClose: () => void;
}) {
  const { data } = useWorkspace(),
    research = useAction(),
    save = useAction(),
    enrich = useAction(),
    draft = useAction<{ draft: Draft }>(),
    navigate = useNavigate(),
    { config } = useSession();
  const lead = data?.leads.find((l) => l.id === leadId);
  const prepareDraft = async () => {
    if (!lead) return;
    try {
      const result = await draft.mutateAsync({
        path: `/leads/${encodeURIComponent(lead.id)}/draft`,
      });
      onClose();
      navigate(
        `/app/communications?draft=${encodeURIComponent(result.draft.id)}`,
      );
      toast.success("Your first draft is ready for review.");
    } catch {
      /* Handled by mutation. */
    }
  };
  return (
    <Modal open={!!leadId} onClose={onClose} title="Company research" drawer>
      {lead && (
        <div className="drawer-content">
          <div className="drawer-company">
            <CompanyMark name={lead.company} />
            <div>
              <h2>{lead.company}</h2>
              <span>{lead.industry}</span>
            </div>
            <Score value={lead.score} small />
          </div>
          <div className="company-facts">
            <span>
              <MapPin size={14} />
              {lead.location}
            </span>
            <span>
              <Users size={14} />
              {lead.employees?.toLocaleString() || "Unknown"} employees
            </span>
            {lead.domain && (
              <span>
                <Globe size={14} />
                {lead.source === "demo" ? (
                  lead.domain
                ) : (
                  <ExternalLink href={`https://${lead.domain}`}>
                    {lead.domain}
                  </ExternalLink>
                )}
              </span>
            )}
          </div>
          <div className="drawer-actions">
            <button
              className="button primary"
              disabled={draft.isPending}
              onClick={() => void prepareDraft()}
            >
              {draft.isPending ? (
                <Busy text="Drafting…" />
              ) : (
                <>
                  <Mail size={16} />
                  Draft outreach
                </>
              )}
            </button>
            <button
              className="button secondary"
              disabled={save.isPending}
              onClick={() =>
                save.mutate(
                  {
                    path: `/leads/${encodeURIComponent(lead.id)}`,
                    method: "PATCH",
                    body: { stage: lead.stage === "saved" ? "new" : "saved" },
                  },
                  {
                    onSuccess: () =>
                      toast.success(
                        lead.stage === "saved"
                          ? "Removed from saved leads."
                          : "Lead saved.",
                      ),
                  },
                )
              }
            >
              {lead.stage === "saved" ? (
                <Check size={16} />
              ) : (
                <Bookmark size={16} />
              )}{" "}
              {lead.stage === "saved" ? "Saved" : "Save lead"}
            </button>
          </div>
          <section className="drawer-section">
            <h3>
              Why this company fits{" "}
              <span>Fit score, not conversion probability</span>
            </h3>
            <div className="score-breakdown">
              {lead.breakdown.map((p) => (
                <div key={p.label}>
                  <div>
                    <strong>{p.label}</strong>
                    <span>
                      {p.points}/{p.max}
                    </span>
                  </div>
                  <div className="score-track">
                    <i style={{ width: `${(p.points / p.max) * 100}%` }} />
                  </div>
                  <small>{p.reason}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="drawer-section">
            <h3>Your way in</h3>
            {lead.contacts.length ? (
              lead.contacts.slice(0, 4).map((c, i) => (
                <div className="contact-card" key={c.id}>
                  <span className="contact-avatar">
                    <UserRound size={20} />
                  </span>
                  <div>
                    <strong>{c.name}</strong>
                    <span>{c.title}</span>
                    <small>
                      {c.email || "Email not yet enriched"}
                      {c.emailVerified ? " · Apollo verified" : ""}
                    </small>
                  </div>
                  {i === 0 && !c.email && (
                    <button
                      className="button secondary compact"
                      disabled={enrich.isPending}
                      onClick={() =>
                        enrich.mutate(
                          {
                            path: `/leads/${encodeURIComponent(lead.id)}/enrich`,
                            body: { approved: true },
                          },
                          {
                            onSuccess: () =>
                              toast.success("Contact enrichment complete."),
                          },
                        )
                      }
                    >
                      {enrich.isPending ? "Enriching…" : "Reveal contact"}
                    </button>
                  )}
                </div>
              ))
            ) : (
              <p>
                No buyer identified yet. Use a known recipient when reviewing
                your draft.
              </p>
            )}
            {config.mode === "live" && !lead.contacts[0]?.email && (
              <p className="helper-text">
                “Reveal contact” uses Apollo enrichment and may consume credits
                on your plan.
              </p>
            )}
          </section>
          <section className="drawer-section research-content">
            <div className="research-title">
              <h3>
                <Sparkles size={17} />
                Research brief
              </h3>
              {lead.report && (
                <button
                  className="icon-button"
                  title="Download research brief"
                  aria-label="Download research brief"
                  onClick={() => exportReport(lead.company, lead.report!)}
                >
                  <Download size={17} />
                </button>
              )}
            </div>
            {!lead.report ? (
              <div className="research-empty">
                <FileBrief />
                <h4>Meet the company before the call.</h4>
                <p>
                  Prepare company context, public vendor opportunities, and a
                  suggested outreach strategy.
                </p>
                <button
                  className="button primary"
                  disabled={research.isPending}
                  onClick={() =>
                    research.mutate({
                      path: `/leads/${encodeURIComponent(lead.id)}/research`,
                    })
                  }
                >
                  {research.isPending ? (
                    <Busy text="Researching company…" />
                  ) : (
                    <>
                      <Sparkles size={16} />
                      Prepare research brief
                    </>
                  )}
                </button>
                {research.isPending && (
                  <small role="status">
                    Checking public sources and building your brief. This can
                    take a minute.
                  </small>
                )}
              </div>
            ) : (
              <>
                <div className="report-meta">
                  <span
                    className={`badge ${lead.report.provider === "demo" ? "neutral" : "blue"}`}
                  >
                    {lead.report.provider === "demo"
                      ? "Illustrative demo brief"
                      : "AI research"}
                  </span>
                  <span>
                    {new Date(lead.report.generatedAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="report-summary" dir="auto">
                  {lead.report.summary}
                </p>
                <h4>Where your offer connects</h4>
                <ul className="report-list" dir="auto">
                  {lead.report.fit.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
                <h4>Opportunities & discussion areas</h4>
                {lead.report.opportunities.length ? (
                  lead.report.opportunities.map((o, i) => (
                    <article className="opportunity" key={i}>
                      <span
                        className={`badge ${o.status === "Verified" ? "green" : "amber"}`}
                      >
                        {o.status}
                      </span>
                      <h5 dir="auto">{o.title}</h5>
                      <p dir="auto">{o.detail}</p>
                      {o.sourceUrl && (
                        <ExternalLink href={o.sourceUrl}>
                          View source
                        </ExternalLink>
                      )}
                    </article>
                  ))
                ) : (
                  <p className="helper-text">
                    No current buying opportunity was verified. Use discovery to
                    understand priorities.
                  </p>
                )}
                <h4>A thoughtful approach</h4>
                <ol className="strategy-list" dir="auto">
                  {lead.report.strategy.map((s, i) => (
                    <li key={i}>
                      <span>{i + 1}</span>
                      <div>
                        <strong>{s.stage}</strong>
                        <p>{s.action}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="verification-note">
                  <Info size={17} />
                  <div>
                    <strong>Keep these questions open</strong>
                    {lead.report.caveats.map((c, i) => (
                      <p key={i} dir="auto">
                        {c}
                      </p>
                    ))}
                  </div>
                </div>
                {lead.report.sources.length > 0 && (
                  <div className="report-sources">
                    <h4>Research sources</h4>
                    {lead.report.sources.map((s, i) => (
                      <div key={i}>
                        <ExternalLink href={s.url}>{s.title}</ExternalLink>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  className="button secondary full-width"
                  disabled={research.isPending}
                  onClick={() =>
                    research.mutate({
                      path: `/leads/${encodeURIComponent(lead.id)}/research`,
                    })
                  }
                >
                  {research.isPending ? (
                    <Busy text="Checking research…" />
                  ) : (
                    <>
                      <RefreshCw size={15} />
                      Check research cache
                    </>
                  )}
                </button>
                <p className="helper-text">
                  Briefs are reused for 24 hours while your profile and company
                  details match.
                </p>
              </>
            )}
          </section>
          <div className="drawer-bottom">
            <span>Ready to start a conversation?</span>
            <button
              className="button primary"
              disabled={draft.isPending}
              onClick={() => void prepareDraft()}
            >
              Draft an introduction <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
function FileBrief() {
  return (
    <span className="research-empty-icon">
      <Sparkles size={27} />
    </span>
  );
}
