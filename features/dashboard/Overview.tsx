import { StatePanel } from "@/components/StatePanel";
import Link from "next/link";
import {
  Package,
  CircleCheck,
  Clock,
  ShoppingCart,
  Mail,
  ArrowRight,
  Building2,
  Globe,
  List,
  Plus,
  Store,
} from "lucide-react";
import Actions from "../listings/Actions";
import { priceLabel, photoUrl } from "../listings/schema";
import Photo from "../marketplace/Photo";
import Timeline from "./Timeline";
import type { Activity, Section, Summary } from "./schema";

export type OverviewProps = {
  companyId: string;
  summary: Section<Summary>;
  activity: Section<Activity[]>;
  older: boolean;
};
const card = "bg-surface-card border border-border rounded-md";
const link = "text-primary text-label-lg hover:underline";
function Stats({ counts: c }: { counts: Summary["counts"] }) {
  return (
    <nav className="stats" aria-label="Listing statistics">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(
          [
            ["Total listings", c.total_listings, "", "text-on-surface"],
            [
              "Available",
              c.available_listings,
              "?status=available",
              "text-primary",
            ],
            [
              "Reserved",
              c.reserved_listings,
              "?status=reserved",
              "text-warning",
            ],
            ["Sold", c.sold_listings, "?status=sold", "text-on-surface"],
          ] as const
        ).map(([label, value, path, color], i) => {
          const Icon = [Package, CircleCheck, Clock, ShoppingCart][i];
          return (
            <Link
              key={label}
              href={"/listings" + path}
              prefetch={false}
              className={
                card +
                " p-4 sm:p-gutter-lg flex flex-col gap-1 hover:border-primary"
              }
            >
              <Icon className={"stat-icon " + color} />
              <span className="text-body-sm text-text-secondary">{label}</span>
              <strong className={"text-headline-lg tabular-nums " + color}>
                {value.toLocaleString("en-US")}
              </strong>
              <span aria-hidden="true" className="meter">
                <span
                  className={color}
                  style={{
                    width:
                      (c.total_listings
                        ? (100 * value) / c.total_listings
                        : 0) + "%",
                  }}
                />
              </span>
            </Link>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-body-sm text-text-secondary">
        Total also includes
        <Link className={link} href="/listings?status=draft" prefetch={false}>
          Drafts ({c.draft_listings})
        </Link>
        <Link
          className={link}
          href="/listings?status=archived"
          prefetch={false}
        >
          Archived ({c.archived_listings})
        </Link>
      </div>
    </nav>
  );
}
function Recent({
  rows,
  companyId,
}: {
  rows: Summary["recent"];
  companyId: string;
}) {
  return (
    <section className={card + " overflow-hidden"}>
      <header className="px-gutter-lg py-4 border-b border-border flex flex-wrap gap-2 items-center justify-between">
        <h2 className="text-headline-sm">Recent Listings</h2>
        <Link href="/listings" prefetch={false} className={link}>
          Manage all
        </Link>
      </header>
      {!rows.length ? (
        <div className="p-gutter-lg">
          <StatePanel title="No listings yet">
            Publish surplus materials or save a draft to see it here.
          </StatePanel>
          <Link className={link} href="/listings/new">
            Create your first listing
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => {
            const published = r.status === "available";
            const href = "/materials/" + (published ? r.slug : r.id);
            return (
              <li
                key={r.id}
                className="p-4 flex flex-wrap gap-4 items-center justify-between"
              >
                <div className="flex gap-3 min-w-0 flex-1 basis-64">
                  <div className="w-12 h-12 shrink-0 overflow-hidden rounded border border-border">
                    <Photo
                      src={
                        r.photo
                          ? photoUrl(companyId, r.id, r.photo) + "?thumb"
                          : null
                      }
                      alt={r.title}
                    />
                  </div>
                  <div className="min-w-0 [overflow-wrap:anywhere] text-body-sm text-text-secondary">
                    <Link
                      href={href}
                      prefetch={false}
                      className="text-title-md text-on-surface hover:text-primary"
                    >
                      {r.title}
                    </Link>
                    {r.is_demo && (
                      <span className="ml-2 text-label-sm">DEMO</span>
                    )}
                    <p>
                      {r.category} · {r.quantity} {r.unit} · {priceLabel(r)}
                      {r.price === null ? " (" + r.currency + ")" : ""}
                    </p>
                    <p>
                      {r.pickup_city} · Created{" "}
                      <time dateTime={r.created_at}>
                        {new Date(r.created_at).toLocaleDateString("en-GB", {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        })}
                      </time>
                    </p>
                    {published && (
                      <div className="flex flex-wrap gap-x-4 mt-2">
                        <Link href={href} prefetch={false} className={link}>
                          View in marketplace
                        </Link>
                        {r.mapped && (
                          <Link
                            className={link}
                            href={
                              "/explore?material=" + encodeURIComponent(r.slug)
                            }
                            prefetch={false}
                          >
                            View on map
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 items-start">
                  <Actions
                    compact
                    item={{
                      id: r.id,
                      title: r.title,
                      version: r.version,
                      status: r.status,
                    }}
                  />
                  <Link
                    className="px-3 py-1 border border-border rounded text-label-md hover:bg-surface-subtle"
                    href={"/listings/" + r.id + "/edit"}
                    prefetch={false}
                    aria-label={"Edit " + r.title}
                  >
                    Edit
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
function Failure({ message }: { message: string }) {
  return (
    <div className="company-panel" role="alert">
      {message}
      <a href="/dashboard" className={link}>
        Retry dashboard
      </a>
    </div>
  );
}
export default function Overview({
  summary,
  activity,
  companyId,
  older,
}: OverviewProps) {
  return (
    <>
      {summary.data && <Stats counts={summary.data.counts} />}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 min-w-0">
          {summary.data ? (
            <Recent companyId={companyId} rows={summary.data.recent} />
          ) : (
            <Failure message={summary.error} />
          )}
        </div>
        <aside className="workspace-rail lg:col-span-4 flex flex-col gap-6 min-w-0">
          <section id="activity" className="company-panel scroll-mt-24">
            <h2 className="text-headline-sm">Recent Activity</h2>
            {activity.data ? (
              <Timeline rows={activity.data} older={older} />
            ) : (
              <Failure message={activity.error} />
            )}
          </section>
          <nav aria-label="Quick actions" className="company-panel">
            <h2 className="text-headline-sm">Quick Navigation</h2>
            {(
              [
                [Plus, "Create material listing", "/listings/new"],
                [List, "View all listings", "/listings"],
                [Mail, "Company messages", "/messages"],
                [Store, "Open marketplace", "/marketplace"],
                [Globe, "Open global map", "/explore"],
                [Building2, "Edit company profile", "/company/profile"],
              ] as const
            ).map(([Icon, label, path]) => (
              <Link
                href={path}
                key={path}
                prefetch={false}
                className="flex gap-3 items-center text-label-lg hover:text-primary"
              >
                <Icon size={17} aria-hidden />
                {label}
                <ArrowRight size={15} aria-hidden className="ml-auto" />
              </Link>
            ))}
          </nav>
        </aside>
      </div>
    </>
  );
}
