"use client";
import Link from "next/link";
import { Expand, X } from "lucide-react";
import { useRef, useState } from "react";
import Photo from "./Photo";
import type { Card } from "./query";
export default function QuickLook({
  item,
  price,
  condition,
}: {
  item: Card;
  price: string;
  condition: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [active, set] = useState(false);
  return (
    <>
      <button
        type="button"
        className="quick-look"
        title="Quick view"
        aria-label={"Quick view of " + item.title}
        onClick={() => {
          set(true);
          dialog.current?.showModal();
        }}
      >
        <Expand size={18} />
      </button>
      <dialog
        ref={dialog}
        aria-label={"Preview of " + item.title}
        className="lot-preview"
        onClose={() => set(false)}
      >
        {active && (
          <>
            <button
              type="button"
              aria-label="Close quick view"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            <Photo large src={item.image} alt={item.title} />
            <div>
              <p className="text-label-lg text-primary">
                {item.is_demo ? "Demo · " : ""}
                {item.category} · Available
              </p>
              <h2 className="text-headline-md">{item.title}</h2>
              <p>
                {item.quantity} {item.unit} · {condition}
              </p>
              <p>
                {item.company} · {item.city}, {item.country}
              </p>
              <strong>{price}</strong>
              <Link className="company-button" href={"/materials/" + item.slug}>
                View material ↗
              </Link>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
