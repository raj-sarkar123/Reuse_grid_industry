import Brand from "@/components/Brand";
import Link from "next/link";
import Navigation from "@/components/Navigation";
import AuthForm from "./AuthForm";
import type { Mode } from "./validation";
const copy = {
  login: [
    "Sign in to your company account",
    "Access your unified buyer and seller workspace.",
  ],
  signup: [
    "Create your company account",
    "Register to buy and sell industrial materials.",
  ],
  forgot: [
    "Forgot password?",
    "Enter your business email to request a password reset link.",
  ],
  reset: ["Reset your password", "Choose a new password for your account."],
  resend: [
    "Check your email",
    "If verification is needed, open the latest link in this browser. Check your spam folder or request another email below.",
  ],
};
export default function Account({ mode }: { mode: Mode }) {
  const [title, description] = copy[mode];
  return (
    <>
      <Navigation active={"/" + mode} />
      <div className="auth-stage">
        <main>
          <aside className="auth-photo" aria-label="Industrial exchange">
            <Brand />
            <span className="kicker">Industrial material exchange</span>
            <p>
              Give materials{" "}
              <br />a <strong>second life.</strong>
            </p>
            <div>
              Connect industries, trade surplus materials, and build a more
              circular economy.
            </div>
          </aside>
          <div className="auth-panel flex flex-col gap-6">
            <div className="flex flex-col gap-1.5">
              <p className="kicker text-primary mb-3">
                Company access {mode === "signup" && " · 1 / 2"}
              </p>
              <h1 className="text-headline-lg mb-2">{title}</h1>
              <p className="text-body-md text-text-secondary">{description}</p>
            </div>
            <AuthForm mode={mode} />
            <div className="pt-4 border-t border-border text-center text-body-md text-text-secondary">
              {mode === "login"
                ? "New to REVOLTA?"
                : mode === "signup"
                  ? "Already registered?"
                  : ""}
              <Link
                href={mode === "login" ? "/signup" : "/login"}
                className="text-label-lg text-primary hover:text-primary-dark ml-1"
              >
                {mode === "login"
                  ? "Create a company account"
                  : "Back to login"}
              </Link>
            </div>
          </div>
        </main>
        <footer className="max-w-7xl w-full mx-auto text-center text-body-sm text-text-secondary">
          REVOLTA Global Industrial Material Exchange · Give Industrial
          Materials a Second Life.
        </footer>
      </div>
    </>
  );
}
