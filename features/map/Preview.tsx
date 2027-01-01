import Link from "next/link";
import { X, ArrowRight } from "lucide-react";
import Photo from "@/features/marketplace/Photo";
import { priceLabel } from "@/features/listings/schema";
import type { Pin } from "./query";
export default function Preview({
  item,
  close,
  others,
  openList,
}: {
  item: Pin;
  close: () => void;
  others: number;
  openList: () => void;
}) {
  return (
    <aside
      aria-label="Selected material"
      className="absolute z-20 bottom-8 left-3 right-3 lg:top-4 lg:left-auto lg:bottom-auto lg:right-4 lg:w-80 xl:w-88 max-h-[48%] lg:max-h-[calc(100%-3rem)] rounded-md border border-border overflow-auto bg-surface-card shadow-md [overflow-wrap:anywhere]"
    >
      <div className="relative h-20 lg:h-44">
        <Photo eager src={item.image} alt={item.title} />
        <span className="absolute left-3 top-3 rounded bg-primary text-white px-2 py-1 text-label-md">
          {item.is_demo ? "DEMO · " : ""}Available
        </span>
        <button
          onClick={close}
          aria-label="Close preview"
          className="rounded-full bg-white absolute right-2 top-2 p-2"
        >
          <X size={17} />
        </button>
      </div>
      <div className="grid gap-1 lg:gap-2 p-3 lg:p-4">
        <p className="text-primary text-label-md">{item.category}</p>
        <h2 className="text-title-md">{item.title}</h2>
        <div className="grid gap-1 border-y border-border py-2 text-body-md">
          <strong>
            {item.quantity} {item.unit}
          </strong>
          <p>
            {priceLabel(item)}
            {item.price === null && " · " + item.currency}
          </p>
        </div>
        <p className="text-body-md">
          {item.city}, {item.country} ·{" "}
          {item.precision === "exact" ? "Exact pin" : "Approximate area"}
        </p>
        <p className="text-label-lg">{item.company}</p>
        {others > 0 && (
          <button
            onClick={openList}
            className="text-left text-label-md text-primary underline"
          >
            {others} more at this pin · Open area list
          </button>
        )}
        <Link
          prefetch={false}
          className="company-button flex justify-between items-center"
          href={"/materials/" + item.slug}
        >
          View Details <ArrowRight size={16} />
        </Link>
        <Link
          prefetch={false}
          className="text-primary text-label-lg text-center py-1"
          href={"/companies/" + item.companyId}
        >
          View Company
        </Link>
      </div>
    </aside>
  );
}
