import Logout from "./Logout";
import { cookies } from "next/headers";
import { isSession } from "@/lib/supabase/session";
import Link from "next/link";
import { Bell, List, Plus } from "lucide-react";
import Brand from "./Brand";
import MobileMenu from "./MobileMenu";
const workspace = [
  ["/explore", "Explore"],
  ["/marketplace", "Marketplace"],
  ["/dashboard", "My Dashboard"],
  ["/listings", "My Listings"],
  ["/company/profile", "Company Profile"],
];
const account = [
  ["/login", "Login"],
  ["/signup", "Register"],
];
import { logoUrl, type PublicCompany } from "@/features/company/schema";
export default async function Navigation({
  active,
  company,
}: {
  active: string;
  company?: PublicCompany;
}) {
  const image = company && logoUrl(company);
  const map = active === "/explore";
  // Only selects the navigation variant. Protected screens validate the user independently.
  const member = (await cookies())
    .getAll()
    .some((c) => isSession(c.name) && c.value);
  const links = member
    ? workspace
    : [
        ["/marketplace", "Marketplace"],
        ["/explore", "Explore Map"],
        ["/company/profile", "Companies"],
        map ? ["/dashboard", "Dashboard"] : ["/#how-it-works", "How It Works"],
      ];
  const current = active.replace("[id]", "demo");
  return (
    <header className="sticky top-0 z-40 bg-surface-card border-b border-border">
      <div
        className={
          "mx-auto px-gutter-md lg:px-gutter-xl h-16 flex items-center justify-between gap-2 " +
          (map ? "" : "max-w-7xl")
        }
      >
        <div className="flex items-center gap-2">
          <Brand />
          {!company &&
            active !== "/onboarding/company" &&
            !map && active !== "/marketplace" &&
            active !== "/materials" &&
            active !== "/companies" && (
              <span
                title="DEMO preview only"
                className="bg-navy text-on-navy rounded-sm px-1.5 py-0.5 text-label-sm"
              >
                DEMO
              </span>
            )}
        </div>
        <nav aria-label="Primary" className="hidden xl:flex items-center gap-6">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={current === href ? "page" : undefined}
              className={
                "text-label-lg " +
                (current === href
                  ? "text-primary border-b-2 border-primary py-5"
                  : "text-text-secondary hover:text-primary")
              }
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {member ? (
            <button
              disabled
              aria-label="Notifications"
              className="hidden sm:grid relative place-items-center w-10 h-10 rounded border border-border"
            >
              <Bell size={16} />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-on-primary text-label-sm">
                2
              </span>
            </button>
          ) : map ? null : (
            <>
              <Link
                href="/login"
                className="hidden sm:block text-label-lg px-3 py-2 hover:text-primary"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="hidden sm:block text-label-lg border border-border-strong rounded px-3.5 py-2 hover:bg-surface-subtle"
              >
                Register
              </Link>
            </>
          )}
          <Link
            href="/listings/new"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark text-label-lg"
          >
            <Plus size={16} />
            List a Material
          </Link>
          {member && company && (
            <Link
              href="/company/profile"
              className="hidden 2xl:flex items-center gap-2 pl-2 border-l border-border text-label-md"
            >
              {image && (
                <img
                  src={image}
                  alt=""
                  className="w-8 h-8 rounded-sm border border-border object-cover"
                />
              )}
              <span className="max-w-32 truncate">{company.name}</span>
            </Link>
          )}
          {member && <Logout />}
          <MobileMenu
            links={[
              ...links,
              ["/listings/new", "List a Material"],
              ...(!member ? account : []),
            ]}
          />
        </div>
      </div>
    </header>
  );
}
