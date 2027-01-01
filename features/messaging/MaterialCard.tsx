import Link from "next/link";
import Photo from "../marketplace/Photo";
import { priceLabel } from "../listings/schema";
import type { Material } from "./types";
export default function MaterialCard({
  item,
  available = true,
  compact = false,
}: {
  item: Material;
  available?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="material-context flex gap-3 items-center bg-surface-subtle p-3 rounded border border-border text-body-sm">
      <div className="w-16 h-16 rounded overflow-hidden shrink-0">
        <Photo src={available ? item.image : null} alt={item.title} eager />
      </div>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="text-label-sm text-primary">
          {item.category} · {item.seller}
        </p>
        <strong className="line-clamp-2">{item.title}</strong>
        <p className="text-text-secondary">
          {item.quantity} {item.unit} · {priceLabel(item)}
        </p>
        {!available ? (
          <span>Listing unavailable · Original inquiry details</span>
        ) : (
          !compact && (
            <Link
              href={"/materials/" + item.slug}
              className="text-label-md text-primary underline"
            >
              View Material
            </Link>
          )
        )}
      </div>
    </div>
  );
}
