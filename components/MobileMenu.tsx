"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useMenu } from "@/hooks/useMenu";
export default function MobileMenu({ links }: { links: string[][] }) {
  const { open, setOpen, trigger } = useMenu();
  return (
    <div className="xl:hidden">
      <button
        ref={trigger}
        aria-expanded={open}
        aria-controls="mobile"
        aria-label="Navigation"
        className="p-2"
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        id="mobile"
        hidden={!open}
        className="absolute top-full inset-x-0 p-4 bg-surface-card border-b border-border shadow-md max-h-[80dvh] overflow-auto"
      >
        {links.map(([href, label]) => (
          <Link
            className="block p-3 text-label-lg hover:bg-surface-subtle"
            key={href}
            href={href}
            onClick={() => setOpen(false)}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
