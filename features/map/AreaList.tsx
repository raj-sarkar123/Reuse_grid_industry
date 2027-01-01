import { useEffect, useRef, useState } from "react";
import { Product } from "../marketplace/Marketplace";
import type { Pin } from "./query";
// Bound React and image work on view changes, even for a full world query.
export default function AreaList({ items }: { items: Pin[] }) {
  const [shown, setShown] = useState(24);
  const next = useRef<HTMLButtonElement>(null);
  const region = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = next.current;
    if (!node || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setShown((n) => n + 24);
      },
      { root: region.current, rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shown, items.length]);
  return (
    <section
      ref={region}
      aria-label="Materials in view"
      className="relative flex-1 min-h-0 mx-3 mb-3 overflow-y-auto overscroll-contain grid auto-rows-max gap-4 content-start sm:grid-cols-2 min-[1180px]:grid-cols-3 2xl:grid-cols-4"
    >
      {items.slice(0, shown).map((item, index) => (
        <Product eager={index < 4} key={item.id} item={item} />
      ))}
      {shown < items.length && (
        <button
          ref={next}
          className="col-span-full text-primary py-3"
          onClick={() => setShown((n) => n + 24)}
        >
          Show more materials
        </button>
      )}
    </section>
  );
}
