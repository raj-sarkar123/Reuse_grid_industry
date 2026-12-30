import Link from "next/link";
import Brand from "@/components/Brand";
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
    <div className="min-h-screen flex flex-col justify-between p-gutter-md lg:p-gutter-xl">
      <header className="max-w-7xl w-full mx-auto flex flex-wrap gap-3 items-center justify-between">
        <Brand />
        <Link
          href="/marketplace"
          className="text-label-lg text-text-secondary hover:text-primary"
        >
          Browse Marketplace
        </Link>
      </header>
      <main className="w-full max-w-md mx-auto my-12">
        <div className="bg-surface-card border border-border rounded-md p-gutter-lg sm:p-gutter-xl flex flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-headline-md">{title}</h1>
            <p className="text-body-md text-text-secondary">{description}</p>
          </div>
          <AuthForm mode={mode} />
          <div className="pt-4 border-t border-border text-center text-body-md text-text-secondary">
            {mode === "login"
              ? "New to ReUseGrid?"
              : mode === "signup"
                ? "Already registered?"
                : ""}
            <Link
              href={mode === "login" ? "/signup" : "/login"}
              className="text-label-lg text-primary hover:text-primary-dark ml-1"
            >
              {mode === "login" ? "Register your company" : "Back to login"}
            </Link>
          </div>
        </div>
      </main>
      <footer className="max-w-7xl w-full mx-auto text-center text-body-sm text-text-secondary">
        ReUseGrid Global Industrial Material Exchange · Give Industrial
        Materials a Second Life.
      </footer>
    </div>
  );
}
