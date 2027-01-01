import Link from "next/link";
import type { MaterialPreview } from "@/types/material";
export default function MaterialCard({
  item,
  featured = false,
}: {
  item: MaterialPreview;
  featured?: boolean;
}) {
  return (
    <Link
      href="/materials/demo"
      data-step
      title="Open the sample detail page"
      className="material-tile group bg-surface-card border border-border hover:border-primary rounded-md overflow-hidden flex flex-col transition-colors duration-state-change"
    >
      <div className="relative">
        <img
          src={item.image}
          alt={item.title}
          loading="lazy"
          className={"w-full object-cover " + (featured ? "h-48" : "h-44")}
        />
        <div className="absolute top-2.5 left-2.5 flex gap-1.5 text-label-sm">
          <span
            className={
              "px-2 py-0.5 rounded-sm " +
              (item.status === "Available"
                ? "bg-success-container text-on-success-container"
                : "bg-warning-container text-on-warning-container")
            }
          >
            {item.status}
          </span>
          <span className="px-2 py-0.5 rounded-sm bg-navy text-on-navy">
            DEMO
          </span>
        </div>
      </div>
      <div
        className={
          "flex flex-col gap-2 flex-1 " + (featured ? "p-gutter-lg" : "p-4")
        }
      >
        <span
          className={
            "text-primary " + (featured ? "text-label-md" : "text-label-sm")
          }
        >
          {item.category}
        </span>
        <h3 className="text-title-md group-hover:text-primary">{item.title}</h3>
        <p className="text-body-sm text-text-secondary">{item.location}</p>
        <div className="mt-auto pt-3 border-t border-border flex flex-wrap gap-1 items-center justify-between tabular-nums">
          <span className="font-mono text-mono-md">{item.quantity}</span>
          <span className={featured ? "text-label-lg" : "text-label-md"}>
            {item.price}
          </span>
        </div>
      </div>
    </Link>
  );
}
