import UnreadBadge from "@/features/messaging/UnreadBadge";
import { navigationIdentity } from "@/features/company/data";
import Logout from "./Logout";
import { cookies } from "next/headers";
import { isSession } from "@/lib/supabase/session";
import Link from "next/link";
import Form from "next/form";
import NavigationHint from "./NavigationHint";
import { House, Plus, Compass, Store } from "lucide-react";
import Brand from "./Brand";
import MobileMenu from "./MobileMenu";
const workspace = [
  ["/explore", "Explore"],
  ["/marketplace", "Marketplace"],
  ["/dashboard", "My Dashboard"],
  ["/listings", "My Listings"],
  ["/company/profile", "My Company Profile"],
];
const account = [
  ["/login", "Login"],
  ["/signup", "Register"],
];
import { type PublicCompany } from "@/features/company/schema";
export default async function Navigation({
  active,
  company,
}: {
  active: string;
  company?: PublicCompany;
}) {
  const map = active === "/explore";
  // Only selects the navigation variant. Protected screens validate the user independently.
  const member = (await cookies())
    .getAll()
    .some((c) => isSession(c.name) && c.value);
  const identity = member
    ? (company ?? (await navigationIdentity()))
    : undefined;
  const name = identity?.name;
  const links = member
    ? workspace
        .slice(2)
        .map(([href, label]) => [
          href === "/company/profile" && identity?.id
            ? "/companies/" + identity.id
            : href,
          label,
        ])
    : [
        ["/company/profile", "Companies"],
        map ? ["/dashboard", "Dashboard"] : ["/#how-it-works", "How It Works"],
        ...account,
      ];
  const current = active.replace("[id]", "demo");
  return (
    <header
      data-home={active === "/" || undefined}
      data-page={active}
      className="site-bar sticky top-0 z-40"
    >
      <div
        className={
          "mx-auto px-gutter-md lg:px-gutter-xl h-16 flex items-center justify-between gap-2 " +
          (map ? "" : "max-w-7xl")
        }
      >
        {active === "/dashboard" && (
          <Form className="dash-search" action="/marketplace">
            <input
              type="search"
              name="q"
              placeholder="Search materials or grades"
              aria-label="Search marketplace"
              maxLength={100}
            />
          </Form>
        )}
        <div className="brand-block flex items-center gap-2">
          <Brand />
          {active === "/materials/[id]" && (
            <span
              title="DEMO preview only"
              className="bg-navy text-on-navy rounded-sm px-1.5 py-0.5 text-label-sm"
            >
              DEMO
            </span>
          )}
        </div>
        <nav aria-label="Primary" className="flex items-center gap-4">
          <Link aria-label="Home" title="Home" href="/" className="home-link">
            <House size={18} />
            <NavigationHint />
          </Link>
          {workspace.slice(0, 2).map(([href, label], i) => (
            <Link
              key={href}
              href={href}
              title={label}
              aria-current={current === href ? "page" : undefined}
              className={
                "text-label-lg " +
                (current === href
                  ? "text-primary border-b-2 border-primary py-5"
                  : "text-text-secondary hover:text-primary")
              }
            >
              {i ? <Store size={18} /> : <Compass size={18} />}
              <span>{label}</span>
              <NavigationHint />
            </Link>
          ))}
        </nav>
        <div className="nav-actions flex items-center gap-1">
          {member ? (
            <UnreadBadge />
          ) : map ? null : (
            <>
              <Link
                href="/login"
                className="hidden sm:block text-label-lg px-3 py-2 hover:text-primary"
              >
                Login
                <NavigationHint />
              </Link>
              <Link
                href="/signup"
                className="hidden sm:block text-label-lg border border-border-strong rounded px-3.5 py-2 hover:bg-surface-subtle"
              >
                Register
                <NavigationHint />
              </Link>
            </>
          )}
          <Link
            href="/listings/new"
            title="List Material"
            aria-label="List Material"
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-dark text-label-lg"
          >
            <Plus size={16} />
            <span>List Material</span>
            <NavigationHint />
          </Link>
          <MobileMenu companyName={name} links={links}>
            {member && <Logout />}
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
