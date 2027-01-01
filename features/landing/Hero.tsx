"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  RotateCcw,
  MoveHorizontal,
} from "lucide-react";
import { globe, hubs } from "./earth";

export default function Hero() {
  const root = useRef<HTMLElement>(null),
    longitude = useRef(78),
    move = useRef(() => {}),
    drag = useRef<number | null>(null);
  useEffect(() => {
    const hero = root.current!,
      canvas = hero.querySelector("canvas")!,
      img = hero.querySelector("img")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      current = 78,
      stopped = false,
      draw: ReturnType<typeof globe> | undefined;
    function update() {
      frame = 0;
      const scroll = reduced.matches
        ? 0
        : Math.min(
            1,
            Math.max(0, -hero.getBoundingClientRect().top / hero.offsetHeight),
          );
      if (scroll >= 1) return;
      hero.style.setProperty("--rise", scroll * 160 + "px");
      hero.style.setProperty("--drift", scroll * 85 + "px");
      const target = longitude.current + scroll * 44;
      current += reduced.matches ? target - current : (target - current) * 0.19;
      draw?.(current);
      if (Math.abs(target - current) > 0.05) schedule();
    }
    function schedule() {
      if (!frame && !stopped) frame = requestAnimationFrame(update);
    }
    move.current = schedule;
    img
      .decode()
      .then(() => {
        if (stopped) return;
        draw = globe(
          canvas,
          img,
          Array.from(hero.querySelectorAll<HTMLElement>(".hub")),
        );
        hero.dataset.stage = "ready";
        schedule();
      })
      .catch(() => {
        if (!stopped) hero.dataset.stage = "fallback";
      });

    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
    };
  }, []);
  function turn(lon: number) {
    longitude.current = lon;
    move.current();
  }
  return (
    <section
      className="orbit"
      ref={root}
      aria-label="Industrial material exchange"
      onPointerMove={(e) => {
        if (drag.current !== null) {
          turn(longitude.current + (drag.current - e.clientX) * 0.34);
          drag.current = e.clientX;
        } else if (
          e.pointerType === "mouse" &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches &&
          Math.abs(longitude.current - 78) < 6 &&
          !(e.target as Element).closest("a,button")
        )
          turn(78 + 10 * (e.clientX / innerWidth - 0.5));
      }}
    >
      <h1>ReUseGrid</h1>
      <div className="planet">
        <img hidden src="/industry/earth.webp" fetchPriority="high" alt="" />
        <canvas
          tabIndex={0}
          role="slider"
          aria-label="Rotate Earth, use arrow keys or drag"
          aria-valuemin={-180}
          aria-valuemax={180}
          aria-valuenow={78}
          onKeyDown={(e) => {
            if (["ArrowRight", "ArrowLeft", "Home"].includes(e.key)) {
              e.preventDefault();
              turn(
                e.key === "Home"
                  ? 78
                  : longitude.current + (e.key === "ArrowRight" ? 10 : -10),
              );
            }
          }}
          onPointerDown={(e) => {
            drag.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => (drag.current = null)}
        />
        {hubs.map(([name, lon, lat]) => (
          <Link
            className="hub"
            hidden
            key={name}
            prefetch={false}
            href={"/explore?viewpoint=" + lon + "," + lat + ",9"}
            aria-label={"Explore " + name}
          >
            <span>{name}</span>
          </Link>
        ))}
      </div>
      <div className="orbit-intro">
        <p className="kicker">
          <i /> Global material exchange
        </p>
        <h2>
          Industrial surplus, <br />
          back in use.
        </h2>
      </div>
      <div className="orbit-actions action-pair">
        <Link href="/marketplace">
          Browse materials <ArrowUpRight size={17} />
        </Link>
        <Link href="/explore">Explore map</Link>
      </div>
      <div className="orbit-foot">
        <a href="#journey">
          <ArrowDown size={16} />
          Scroll to discover
        </a>
        <span>
          <MoveHorizontal size={17} /> Drag to rotate
        </span>
        <button onClick={() => turn(78)}>
          <RotateCcw size={15} /> Center on India
        </button>
      </div>
    </section>
  );
}
