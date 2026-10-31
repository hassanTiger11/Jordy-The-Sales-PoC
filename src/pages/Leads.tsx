import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Download,
  Bookmark,
  FileText,
  Target,
  Sparkles,
  Mail,
  CalendarDays,
  ArrowDownWideNarrow,
  MapPin,
  Check,
  ArrowRight,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useWorkspace, useAction } from "../lib/api";
import { useSession } from "../lib/session";
import {
  PageHeading,
  CompanyMark,
  Score,
  Empty,
  Modal,
  Busy,
} from "../components/ui";
import { LeadDrawer } from "../components/LeadDrawer";
import { CommaInput } from "./Profile";
import { exportLeads } from "../lib/download";
import { industries, employeeRanges } from "../../shared/domain";
import type { Profile } from "../../shared/domain";

export function Leads() {
  const { data } = useWorkspace(),
    { config } = useSession(),
    save = useAction(),
    [query, setQuery] = useState(""),
    [tab, setTab] = useState("all"),
    [sector, setSector] = useState("all"),
    [sort, setSort] = useState("fit"),
    [leadId, setLeadId] = useState<string | null>(null),
    [searchOpen, setSearchOpen] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [resultIds, setResultIds] = useState<string[] | null>(null);
  if (!data) return null;
  const leads = data.leads
    .filter(
      (l) =>
        (tab !== "saved" || l.stage === "saved") &&
        (tab !== "researched" || !!l.report) &&
        (sector === "all" || l.industry === sector) &&
        (!resultIds || resultIds.includes(l.id)) &&
        `${l.company} ${l.location} ${l.contacts.map((c) => `${c.name} ${c.title}`).join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "company"
        ? a.company.localeCompare(b.company)
        : b.score - a.score,
    );
  const strong = data.leads.filter((l) => l.score >= 80).length,
    drafts = data.drafts.filter((d) => d.status === "draft").length,
    upcoming = data.meetings.filter(
      (m) => Date.parse(m.start) > Date.now() && m.status !== "uncertain",
    ).length;
  const metrics = [
    {
      name: "Companies in your pipeline",
      value: data.leads.length,
      icon: Target,
      note: "A focused place to start",
      style: "blue",
    },
    {
      name: "Strong profile matches",
      value: strong,
      icon: Sparkles,
      note: "Fit score of 80 or above",
      style: "green",
    },
    {
      name: "Drafts ready for review",
      value: drafts,
      icon: Mail,
      note: "A first move, in your voice",
      style: "purple",
    },
    {
      name: "Upcoming conversations",
      value: upcoming,
      icon: CalendarDays,
      note: "Your next chance to connect",
      style: "amber",
    },
  ];
  return (
    <>
      <PageHeading
        title="Your next conversation starts here."
        description="Good-fit companies, useful context, and a clear next step."
        action={
          <button
            className="button primary"
            onClick={() => setSearchOpen(true)}
          >
            <Sparkles size={17} />
            Find matching leads
            <ArrowUpRight size={16} />
          </button>
        }
      />
      <div className="metric-grid">
        {metrics.map((m) => (
          <div className="metric-card" key={m.name}>
            <div>
              <span>{m.name}</span>
              <span className={`metric-icon ${m.style}`}>
                <m.icon size={18} />
              </span>
            </div>
            <strong>{m.value.toString().padStart(2, "0")}</strong>
            <small>{m.note}</small>
          </div>
        ))}
      </div>
      <section className="pipeline-banner">
        <span className="banner-spark">
          <Sparkles size={28} />
        </span>
        <div>
          <h2>A little research. A better first conversation.</h2>
          <p>
            Open a company to understand the fit, meet the buyer, and prepare
            your approach.
          </p>
        </div>
        <button
          className="button banner-button"
          disabled={!data.leads.length}
          onClick={() => setLeadId(data.leads[0]?.id || null)}
        >
          Explore a company <ArrowRight size={16} />
        </button>
      </section>
      <section className="panel lead-panel">
        <div className="panel-top">
          <div className="panel-title">
            <h2>Your matching leads</h2>
            <span className="count-pill">{data.leads.length}</span>
          </div>
          <button
            className="button secondary compact"
            onClick={() => {
              exportLeads(
                selected.length
                  ? leads.filter((l) => selected.includes(l.id))
                  : leads,
              );
              toast.success("Lead list exported.");
            }}
            disabled={!leads.length}
          >
            <Download size={15} />
            Export {selected.length ? "selected" : ""}
          </button>
        </div>
        <div className="pipeline-tabs" role="tablist" aria-label="Lead views">
          {[
            { id: "all", label: "All leads", count: data.leads.length },
            {
              id: "saved",
              label: "Saved leads",
              count: data.leads.filter((l) => l.stage === "saved").length,
            },
            {
              id: "researched",
              label: "Researched",
              count: data.leads.filter((l) => l.report).length,
            },
          ].map((t) => (
            <button
              role="tab"
              aria-selected={tab === t.id}
              key={t.id}
              className={tab === t.id ? "active" : ""}
              onClick={() => {
                setTab(t.id);
                setSelected([]);
              }}
            >
              {t.label}
              <span>{t.count}</span>
            </button>
          ))}
        </div>
        <div className="table-toolbar">
          <label className="search-input">
            <Search size={17} />
            <input
              aria-label="Search companies or buyers"
              placeholder="Search companies or buyers…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                className="icon-button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={14} />
              </button>
            )}
          </label>
          <div className="table-controls">
            <label className="select-with-icon">
              <SlidersHorizontal size={15} />
              <select
                aria-label="Filter industry"
                value={sector}
                onChange={(e) => setSector(e.target.value)}
              >
                <option value="all">All industries</option>
                {[...new Set(data.leads.map((l) => l.industry))].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-with-icon">
              <ArrowDownWideNarrow size={15} />
              <select
                aria-label="Sort leads"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="fit">Highest fit</option>
                <option value="company">Company name</option>
              </select>
            </label>
          </div>
        </div>
        {resultIds && (
          <div className="search-result-note">
            <span>
              Latest search: {resultIds.length} companies. Scores use your saved
              profile.
            </span>
            <button onClick={() => setResultIds(null)} className="text-link">
              Show all leads <X size={13} />
            </button>
          </div>
        )}
        {leads.length ? (
          <div className="table-scroll">
            <table className="leads-table">
              <thead>
                <tr>
                  <th className="check-col">
                    <input
                      type="checkbox"
                      aria-label="Select all visible leads"
                      checked={
                        !!leads.length &&
                        leads.every((l) => selected.includes(l.id))
                      }
                      onChange={(e) =>
                        setSelected(
                          e.target.checked ? leads.map((l) => l.id) : [],
                        )
                      }
                    />
                  </th>
                  <th>Company</th>
                  <th>Industry & location</th>
                  <th>Key buyer</th>
                  <th>Profile fit</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l, i) => (
                  <tr
                    key={l.id}
                    className={selected.includes(l.id) ? "selected-row" : ""}
                  >
                    <td className="check-col">
                      <input
                        type="checkbox"
                        aria-label={`Select ${l.company}`}
                        checked={selected.includes(l.id)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? [...selected, l.id]
                              : selected.filter((id) => id !== l.id),
                          )
                        }
                      />
                    </td>
                    <td>
                      <button
                        className="company-cell"
                        onClick={() => setLeadId(l.id)}
                      >
                        <CompanyMark name={l.company} index={i} />
                        <span>
                          <strong>{l.company}</strong>
                          <small>
                            {l.employees?.toLocaleString() || "Unknown"}{" "}
                            employees
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <span className="industry-text">{l.industry}</span>
                      <small className="location-line">
                        <MapPin size={11} />
                        {l.location}
                      </small>
                    </td>
                    <td>
                      <strong className="buyer-name">
                        {l.contacts[0]?.name || "Not identified"}
                      </strong>
                      <small>
                        {l.contacts[0]?.title || "Research to learn more"}
                      </small>
                    </td>
                    <td>
                      <button
                        className="score-button"
                        aria-label={`Explain ${l.company} fit score ${l.score}`}
                        onClick={() => setLeadId(l.id)}
                      >
                        <Score value={l.score} small />
                      </button>
                    </td>
                    <td>
                      <span className={`stage ${l.stage}`}>
                        <i />
                        {
                          {
                            new: "New lead",
                            saved: "Saved",
                            contacted: "Contacted",
                            meeting: "Meeting set",
                          }[l.stage]
                        }
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="icon-button"
                          title="View company research"
                          aria-label={`Research ${l.company}`}
                          onClick={() => setLeadId(l.id)}
                        >
                          <FileText size={17} />
                        </button>
                        <button
                          className={`icon-button ${l.stage === "saved" ? "is-saved" : ""}`}
                          title={
                            l.stage === "saved" ? "Unsave lead" : "Save lead"
                          }
                          aria-label={`${l.stage === "saved" ? "Unsave" : "Save"} ${l.company}`}
                          disabled={save.isPending}
                          onClick={() =>
                            save.mutate({
                              path: `/leads/${encodeURIComponent(l.id)}`,
                              method: "PATCH",
                              body: {
                                stage: l.stage === "saved" ? "new" : "saved",
                              },
                            })
                          }
                        >
                          {l.stage === "saved" ? (
                            <Bookmark size={17} fill="currentColor" />
                          ) : (
                            <Bookmark size={17} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Let’s find the right fit."
            action={
              <button
                className="button primary"
                onClick={() => {
                  setQuery("");
                  setSector("all");
                  setTab("all");
                  setResultIds(null);
                }}
              >
                Clear filters
              </button>
            }
          >
            No companies match this view. Adjust your filters or find matching
            leads.
          </Empty>
        )}
        <div className="table-footer">
          <span>
            Showing {leads.length} of {data.leads.length} companies
            {selected.length ? ` · ${selected.length} selected` : ""}
          </span>
          <span>
            <span className="score-dot" />
            Fit is based on your{" "}
            <Link to="/app/profile">ideal customer profile</Link>
          </span>
        </div>
      </section>
      <div className="pipeline-bottom">
        <section className="panel activity-panel">
          <div className="panel-title">
            <h2>At your sales desk</h2>
            <span className="badge neutral">Recent activity</span>
          </div>
          {data.activity.slice(0, 3).map((a) => (
            <div className="activity-item" key={a.id}>
              <span className={`activity-icon ${a.kind}`}>
                <Check size={15} />
              </span>
              <span>{a.text}</span>
              <small>
                {formatDistanceToNow(new Date(a.at), { addSuffix: true })}
              </small>
            </div>
          ))}
        </section>
        <section className="next-step-panel">
          <span>
            <Mail size={20} />
          </span>
          <div>
            <h3>
              {drafts
                ? "Your next introduction is ready."
                : "Start with a useful introduction."}
            </h3>
            <p>
              {drafts
                ? `${drafts} ${drafts === 1 ? "draft is" : "drafts are"} waiting for your personal touch.`
                : "Open a company and let Jordy prepare your first draft."}
            </p>
            <Link to={drafts ? "/app/communications" : "/app/reports"}>
              {" "}
              {drafts ? "Review your drafts" : "Explore research briefs"}{" "}
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </section>
      </div>
      <LeadDrawer leadId={leadId} onClose={() => setLeadId(null)} />
      {data.profile && (
        <SearchDialog
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          profile={data.profile}
          demo={config.mode === "demo"}
          onResults={(ids) => setResultIds(ids)}
        />
      )}
    </>
  );
}
function SearchDialog({
  open,
  onClose,
  profile,
  demo,
  onResults,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  demo: boolean;
  onResults: (ids: string[]) => void;
}) {
  const [locations, setLocations] = useState(profile.locations),
    [titles, setTitles] = useState(profile.titles),
    [sectors, setSectors] = useState(profile.industries),
    [sizes, setSizes] = useState(profile.employeeRanges),
    [page, setPage] = useState(1),
    action = useAction<{ found: number; total: number; ids: string[] }>();
  return (
    <Modal open={open} onClose={onClose} title="Find your matching leads">
      <form
        className="modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate(
            {
              path: "/leads/search",
              body: {
                locations,
                titles,
                industries: sectors,
                employeeRanges: sizes,
                page,
              },
            },
            {
              onSuccess: (r) => {
                onResults(r.ids);
                toast.success(
                  `${r.found} matching companies found${demo ? " in the sample dataset" : ""}.`,
                );
                onClose();
              },
            },
          );
        }}
      >
        <p>
          Start with your ideal customer profile, then focus this search. Your
          saved profile stays the basis for fit scores.
        </p>
        <label htmlFor="search-locations">
          Company headquarters
          <CommaInput
            id="search-locations"
            value={locations}
            onChange={setLocations}
          />
        </label>
        <fieldset>
          <legend>Target industries</legend>
          <div className="choice-chips">
            {industries.map((v) => (
              <button
                type="button"
                key={v}
                className={sectors.includes(v) ? "selected" : ""}
                aria-pressed={sectors.includes(v)}
                onClick={() =>
                  setSectors(
                    sectors.includes(v)
                      ? sectors.filter((x) => x !== v)
                      : [...sectors, v],
                  )
                }
              >
                {v}
              </button>
            ))}
          </div>
        </fieldset>
        <label htmlFor="search-titles">
          Buyer roles
          <CommaInput id="search-titles" value={titles} onChange={setTitles} />
        </label>
        <fieldset>
          <legend>Employee ranges</legend>
          <div className="choice-chips">
            {employeeRanges.map((v) => (
              <button
                type="button"
                aria-pressed={sizes.includes(v)}
                className={sizes.includes(v) ? "selected" : ""}
                key={v}
                onClick={() =>
                  setSizes(
                    sizes.includes(v)
                      ? sizes.filter((x) => x !== v)
                      : [...sizes, v],
                  )
                }
              >
                {v === "5001,1000000" ? "5,001+" : v.replace(",", "–")}
              </button>
            ))}
          </div>
        </fieldset>
        <label htmlFor="search-page">
          Result page
          <input
            id="search-page"
            type="number"
            min={1}
            max={500}
            value={page}
            onChange={(e) => setPage(Number(e.target.value))}
          />
          <small>
            Up to 50 people per page, grouped into companies. Repeat searches
            are cached for 10 minutes.
          </small>
        </label>
        <div className="info-callout">
          <Target size={18} />
          <p>
            {demo
              ? "Search uses fictional sample companies. No external API is called."
              : "Apollo supplies prospects. Email enrichment is a separate action so you can control credit use."}
          </p>
        </div>
        <div className="form-footer">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="button primary"
            disabled={
              action.isPending ||
              !locations.length ||
              !titles.length ||
              !sectors.length ||
              !sizes.length
            }
          >
            {action.isPending ? (
              <Busy text="Finding companies…" />
            ) : (
              <>
                <Search size={16} />
                Find matching leads
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
