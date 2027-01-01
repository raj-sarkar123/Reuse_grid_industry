import Link from "next/link";
import { StatePanel } from "@/components/StatePanel";
import {
  Archive,
  Building2,
  CheckCircle2,
  Clock,
  Plus,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { olderLink, type Activity } from "./schema";
const icons = {
  listing_created: Plus,
  listing_updated: Pencil,
  listing_reserved: Clock,
  listing_sold: CheckCircle2,
  listing_archived: Archive,
  listing_deleted: Trash2,
  listing_status_changed: RefreshCw,
  organization_updated: Building2,
};
function description({ event_type: event, metadata: m }: Activity) {
  switch (event) {
    case "organization_updated":
      return "Company profile was updated.";
    case "listing_created":
      return m.to_status === "available"
        ? "was published."
        : "was created as " + m.to_status + ".";
    case "listing_updated":
      return m.quantity_changed ? "quantity was updated." : "was updated.";
    case "listing_deleted":
      return "was deleted.";
    default:
      return "changed from " + m.from_status + " to " + m.to_status + ".";
  }
}
function relative(time: string) {
  const seconds = Math.floor((Date.now() - Date.parse(time)) / 1000);
  for (const [unit, size] of [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ] as const) {
    if (seconds >= size)
      return new Intl.RelativeTimeFormat("en").format(
        -Math.floor(seconds / size),
        unit,
      );
  }
  return "Just now";
}
export default function Timeline({
  rows,
  older,
}: {
  rows: Activity[];
  older: boolean;
}) {
  return (
    <>
      {!rows.length ? (
        <StatePanel title={older ? "End of history" : "No activity yet"}>
          New listing and profile changes will appear here.
        </StatePanel>
      ) : (
        <ol>
          {rows.slice(0, 5).map((r) => {
            const Icon = icons[r.event_type];
            const exact = new Date(r.created_at).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "long",
              timeZone: "UTC",
            });
            return (
              <li
                key={r.id}
                className="relative ml-3 border-l last:border-transparent border-border pl-6 pb-5 last:pb-0 text-body-sm [overflow-wrap:anywhere]"
              >
                <span className="absolute -left-3 top-0 rounded-full w-6 h-6 grid place-items-center bg-success-container text-primary">
                  <Icon size={14} aria-hidden />
                </span>
                <p>
                  {r.metadata.title && <strong>{r.metadata.title} </strong>}
                  {description(r)}
                </p>
                <p className="text-text-secondary mt-1">
                  {r.actor_name && r.actor_name + " · "}
                  <time
                    dateTime={r.created_at}
                    aria-label={exact}
                    title={exact}
                  >
                    {relative(r.created_at)}
                  </time>
                </p>
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap gap-4 text-label-lg text-primary">
        {older && <Link href="/dashboard#activity">Latest activity</Link>}
        {rows.length > 5 && <Link href={olderLink(rows[4])}>Older activity</Link>}
      </div>
    </>
  );
}
