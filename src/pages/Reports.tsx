import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FileSearch,
  ArrowUpRight,
  Download,
  Sparkles,
  Search,
} from "lucide-react";
import { useWorkspace } from "../lib/api";
import { PageHeading, CompanyMark, Score, Empty } from "../components/ui";
import { LeadDrawer } from "../components/LeadDrawer";
import { exportReport } from "../lib/download";
export function Reports() {
  const { data } = useWorkspace(),
    [leadId, setLeadId] = useState<string | null>(null),
    [query, setQuery] = useState("");
  if (!data) return null;
  const reports = data.leads.filter(
    (l) => l.report && l.company.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        title="A little context. A lot more confidence."
        description="Your company research, buying signals, and suggested approaches in one place."
        action={
          <Link className="button primary" to="/app/leads">
            <Sparkles size={17} />
            Explore your leads
          </Link>
        }
      />
      <section className="panel">
        <div className="panel-top">
          <div className="panel-title">
            <h2>Research briefs</h2>
            <span className="count-pill">{reports.length}</span>
          </div>
          <label className="search-input">
            <Search size={17} />
            <input
              aria-label="Search research briefs"
              placeholder="Find a company…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
        {reports.length ? (
          <div className="report-grid">
            {reports.map((l, i) => (
              <article className="report-card" key={l.id}>
                <div className="report-card-header">
                  <CompanyMark name={l.company} index={i} />
                  <Score value={l.score} small />
                </div>
                <h3>{l.company}</h3>
                <span className="badge neutral">
                  {l.report!.provider === "demo"
                    ? "Illustrative brief"
                    : "AI research"}
                </span>
                <p>{l.report!.summary}</p>
                <div className="report-card-footer">
                  <button className="text-link" onClick={() => setLeadId(l.id)}>
                    Read research brief <ArrowUpRight size={15} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Download ${l.company} brief`}
                    onClick={() => exportReport(l.company, l.report!)}
                  >
                    <Download size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title={
              query
                ? "No briefs match that company."
                : "Your next call deserves a little prep."
            }
            action={
              <Link className="button primary" to="/app/leads">
                <FileSearch size={17} />
                Find a company to research
              </Link>
            }
          >
            {query
              ? "Try a different company name."
              : "Open a matching lead and prepare a research brief. Jordy will bring together the company context, opportunities, and your outreach strategy."}
          </Empty>
        )}
      </section>
      <LeadDrawer leadId={leadId} onClose={() => setLeadId(null)} />
    </>
  );
}
