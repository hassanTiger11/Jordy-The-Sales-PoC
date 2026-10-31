import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Target,
  FileSearch,
  Mail,
  CalendarDays,
  Sparkles,
  ShieldCheck,
  MousePointer2,
  ChevronRight,
} from "lucide-react";
import { Brand, CompanyMark, Score } from "../components/ui";
import { useSession } from "../lib/session";
export function Landing() {
  const { config } = useSession();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" aria-label="Jordy home">
          <Brand />
        </Link>
        <nav aria-label="Product navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#your-workflow">Your workflow</a>
          <a href="#in-control">Why Jordy</a>
        </nav>
        <div className="landing-actions">
          <Link to="/sign-in" className="login-link">
            Log in
          </Link>
          <Link to="/sign-up" className="button primary">
            Meet your agent <ArrowUpRight size={16} />
          </Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="hero-intro">
              <span className="tiny-spark">
                <Sparkles size={15} />
              </span>
              Your next great conversation starts here.
            </div>
            <h1>
              You do the selling.
              <br />
              Jordy does the groundwork.
            </h1>
            <p>
              Meet the AI sales development partner that finds the right
              companies, researches the opportunity, and helps you reach out
              with a reason.
            </p>
            <div className="hero-buttons">
              <Link to="/sign-up" className="button primary large">
                Start with Jordy <ArrowUpRight size={18} />
              </Link>
              <Link
                to={config.mode === "demo" ? "/app/leads" : "/sign-in"}
                className="button secondary large"
              >
                {config.mode === "demo"
                  ? "Explore the demo"
                  : "Open your workspace"}
                <ArrowRight size={17} />
              </Link>
            </div>
            <div className="hero-promise">
              <span>
                <Check size={15} />
                Your voice, your approval
              </span>
              <span>
                <Check size={15} />
                From prospect to conversation
              </span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="preview-window">
              <div className="preview-chrome">
                <div className="window-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <span>Jordy / your next opportunity</span>
                <ShieldCheck size={14} />
              </div>
              <div className="preview-content">
                <div className="preview-heading">
                  <div>
                    <span className="preview-kicker">A focused pipeline</span>
                    <h2>
                      The right people.
                      <br />A good reason to connect.
                    </h2>
                  </div>
                  <span className="preview-spark">
                    <Sparkles size={24} />
                  </span>
                </div>
                <div className="preview-table-heading">
                  <span>Company & buyer</span>
                  <span>Profile fit</span>
                </div>
                {[
                  ["Afaq Digital", "Maha Alharbi", "Procurement Director", 100],
                  [
                    "Namaa Health",
                    "Khalid Mansour",
                    "Head of Procurement",
                    100,
                  ],
                  ["Sahab Logistics", "Reem Hassan", "IT Director", 93],
                ].map((r, i) => (
                  <div className="preview-lead" key={r[0]}>
                    <CompanyMark name={String(r[0])} index={i} />
                    <div>
                      <strong>{r[0]}</strong>
                      <span>
                        {r[1]}
                        <small>{r[2]}</small>
                      </span>
                    </div>
                    <Score value={Number(r[3])} small />
                  </div>
                ))}
                <div className="preview-bottom">
                  <span>
                    <i />
                    Fictional sample pipeline
                  </span>
                  <span>
                    View matching leads <ChevronRight size={13} />
                  </span>
                </div>
              </div>
            </div>
            <div className="floating-brief">
              <div className="brief-check">
                <Check size={18} />
              </div>
              <div>
                <strong>Your prep, taken care of.</strong>
                <span>Company context. Buyer insight. A first draft.</span>
              </div>
            </div>
            <span className="preview-pointer">
              <MousePointer2 size={23} fill="currentColor" />
              You, ready for the conversation
            </span>
          </div>
        </section>
        <section className="integration-band" aria-label="Integrations">
          <p>A familiar workflow. A little more intelligence.</p>
          <div>
            <span>
              <span className="integration-symbol apollo-symbol">a</span>Apollo
            </span>
            <span>
              <span className="integration-symbol openai-symbol">✳</span>OpenAI
            </span>
            <span>
              <Mail size={25} />
              Gmail
            </span>
            <span>
              <CalendarDays size={25} />
              Google Calendar
            </span>
          </div>
        </section>
        <section id="how-it-works" className="workflow-section">
          <div className="section-heading">
            <span className="section-note">
              Make room for the work you do best
            </span>
            <h2>
              Less prospecting.
              <br />
              More possibility.
            </h2>
            <p>
              A clear path from “who should I talk to?” to “let’s book a
              conversation.”
            </p>
          </div>
          <div className="workflow-grid">
            {[
              {
                icon: Target,
                title: "Tell Jordy who you help",
                text: "Set your offer, target markets, company sizes, and buyer roles. Your ideal customer profile guides every search.",
              },
              {
                icon: FileSearch,
                title: "Find a reason to connect",
                text: "Compare companies by fit. Open a research brief for company context, sourced opportunities, and a practical approach.",
              },
              {
                icon: Mail,
                title: "Make the first move yours",
                text: "Review a personal introduction, adjust the wording, and approve it. Then bring the conversation into your calendar.",
              },
            ].map((f, i) => (
              <article key={f.title}>
                <div className="workflow-icon">
                  <f.icon size={25} />
                  <span>{i + 1}</span>
                </div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="your-workflow" className="research-story">
          <div className="story-preview">
            <div className="story-file">
              <FileSearch size={23} />
              <span>Inside a Jordy research brief</span>
              <span className="badge blue">A useful starting point</span>
            </div>
            <div className="story-body">
              <h3>
                Walk into the call
                <br />
                with context.
              </h3>
              <div>
                <Check size={16} />
                <span>What the company does, and how it fits</span>
              </div>
              <div>
                <Check size={16} />
                <span>Public vendor information with sources</span>
              </div>
              <div>
                <Check size={16} />
                <span>The buyer and a suggested approach</span>
              </div>
              <div>
                <Check size={16} />
                <span>What’s verified, and what to ask next</span>
              </div>
            </div>
          </div>
          <div className="story-copy">
            <span className="section-note">Prepared feels different</span>
            <h2>
              Start with understanding.
              <br />
              Build a real relationship.
            </h2>
            <p>
              Jordy brings the company, the buyer, and your offer into one
              place. You spend less time piecing together tabs and more time
              asking the right questions.
            </p>
            <Link
              to={config.mode === "demo" ? "/app/leads" : "/sign-up"}
              className="text-link"
            >
              See the workspace <ArrowUpRight size={17} />
            </Link>
          </div>
        </section>
        <section id="in-control" className="control-section">
          <ShieldCheck size={34} />
          <h2>
            Your partner in prep.
            <br />
            You’re always in control.
          </h2>
          <p>
            Fit scores come with an explanation. Research comes with its
            sources. Outreach waits for your approval. Good sales starts with
            trust.
          </p>
          <Link to="/sign-up" className="button primary large">
            Let’s meet your next customer <ArrowUpRight size={18} />
          </Link>
        </section>
      </main>
      <footer className="landing-footer">
        <Brand small />
        <span>Thoughtful outreach starts with good groundwork.</span>
        <a href="#how-it-works">
          Back to the workflow <ArrowUpRight size={14} />
        </a>
      </footer>
    </div>
  );
}
