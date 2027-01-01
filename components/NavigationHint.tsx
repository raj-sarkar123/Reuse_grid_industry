"use client";
import { useLinkStatus } from "next/link";

export default function NavigationHint() {
  const { pending } = useLinkStatus();
  return pending ? <i className="navigation-hint" aria-hidden="true" /> : null;
}
