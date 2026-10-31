import { SignIn, SignUp } from "@clerk/react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ShieldCheck, Check } from "lucide-react";
import { Brand } from "../components/ui";
import { useSession } from "../lib/session";
export function AuthPage({ signup = false }: { signup?: boolean }) {
  const { config } = useSession();
  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link to="/">
          <Brand light />
        </Link>
        <div>
          <span className="auth-spark">✳</span>
          <h1>
            Your next customer
            <br />
            is out there.
          </h1>
          <p>Let’s find a good reason to start a conversation.</p>
          <ul>
            <li>
              <Check size={18} />A pipeline shaped around your business
            </li>
            <li>
              <Check size={18} />
              Research that helps you ask better questions
            </li>
            <li>
              <Check size={18} />
              Outreach you review before it goes out
            </li>
          </ul>
        </div>
        <small>A little preparation. A better first impression.</small>
      </section>
      <section className="auth-form">
        <Link to="/" className="auth-back">
          Back to Jordy
        </Link>
        {config.mode === "live" ? (
          signup ? (
            <SignUp
              routing="path"
              path="/sign-up"
              signInUrl="/sign-in"
              fallbackRedirectUrl="/app/profile"
            />
          ) : (
            <SignIn
              routing="path"
              path="/sign-in"
              signUpUrl="/sign-up"
              fallbackRedirectUrl="/app/profile"
            />
          )
        ) : (
          <div className="demo-auth">
            <span className="badge blue">Explore Jordy</span>
            <h2>
              Get to know your
              <br />
              sales development partner.
            </h2>
            <p>
              Your demo workspace is ready. Explore fictional companies, prepare
              a research brief, and review your first outreach.
            </p>
            <Link to="/app/profile" className="button primary large full-width">
              Build your demo profile <ArrowUpRight size={18} />
            </Link>
            <Link to="/app/leads" className="button secondary full-width">
              Explore the sample pipeline
            </Link>
            <p className="auth-config">
              <ShieldCheck size={17} />
              Real sign-in becomes available when Clerk keys are configured.
              Demo mode creates no account and sends no messages.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
