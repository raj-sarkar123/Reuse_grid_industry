"use client";
import {
  Ellipsis,
  X,
  LayoutDashboard,
  Package,
  Building2,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import NavigationHint from "./NavigationHint";
import { useMenu } from "@/hooks/useMenu";
export default function MobileMenu({
  links,
  companyName,
  children,
}: {
  links: string[][];
  companyName?: string;
  children?: React.ReactNode;
}) {
  const { open, setOpen, trigger } = useMenu();
  return (
    <div className="menu-wrap">
      <button
        ref={trigger}
        aria-expanded={open}
        aria-controls="mobile"
        aria-label="Navigation"
        className="p-2"
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Ellipsis />}
      </button>
      <nav
        id="mobile"
        hidden={!open}
        className="absolute top-full inset-x-0 p-4 bg-surface-card border-b border-border shadow-md max-h-[80dvh] overflow-auto"
      >
        {companyName && <div className="menu-company">{companyName}</div>}
        {links.map(([href, label]) => {
          const Icon =
            (
              {
                "/dashboard": LayoutDashboard,
                "/listings": Package,
                "/company/profile": Building2,
              } as Record<string, typeof LayoutDashboard>
            )[href.startsWith("/companies/") ? "/company/profile" : href] ??
            ArrowUpRight;
          return (
            <Link
              className="block p-3 text-label-lg hover:bg-surface-subtle"
              key={href}
              href={href}
              onClick={() => setOpen(false)}
            >
              <Icon size={17} />
              {label}
              <NavigationHint />
            </Link>
          );
        })}
        {children}
      </nav>
    </div>
  );
}
