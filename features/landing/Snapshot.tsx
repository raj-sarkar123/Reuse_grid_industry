"use client";
import { useEffect, useRef } from "react";
const metrics = [
  ["Available listings", 1284],
  ["Companies", 418],
  ["Countries", 34],
  ["Material categories", 8],
] as const;
export default function Snapshot() {
  const root = useRef<HTMLDListElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;
    const cells = el.querySelectorAll("dd"),
      format = new Intl.NumberFormat("en-US");
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      function count(now: number) {
        cells.forEach((cell, i) => {
          const p = reduced.matches
            ? 1
            : Math.min(1, Math.max(0, (now - start - i * 85) / 950));
          cell.textContent = format.format(
            Math.round(metrics[i][1] * (1 - (1 - p) ** 3)),
          );
        });
        if (now - start < 1210 && !reduced.matches)
          frame = requestAnimationFrame(count);
      }
      count(start);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <dl ref={root} className="figures tabular-nums">
      {metrics.map(([label, n]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{n.toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}
