"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { Truck, Check, ChevronLeft, ChevronRight } from "lucide-react";
const stages = [
  [
    "Collection",
    "A Mumbai stamping plant sorts 8 tonnes of steel offcuts for pickup.",
  ],
  [
    "In transit",
    "A truck collects the lot and heads south through Pune and Belagavi.",
  ],
  [
    "On approach",
    "The load heads toward Tumakuru. The receiving team prepares the furnace.",
  ],
  [
    "Delivered",
    "A Bengaluru foundry receives the steel for remelting, replacing a new input with recovered material.",
  ],
];
// NASA equirectangular crop, 68–84° E, 22–10° N. Illustrative NH48 waypoints.
const route =
  "M293 175 L306 179 309 184 317 186 324 191 328 197 338 197 351 209 354 223 353 239 360 259 369 270 371 285 375 293 374 318 380 322 383 335 391 352 390 369 402 377 411 382 420 392 427 398 428 409 438 426 444 440 453 447 469 452 475 456 484 458 493 465 504 468 514 476 518 489 523 493 531 507 538 513 546 519 554 529 566 537 575 542";
export default function Journey() {
  const section = useRef<HTMLElement>(null),
    line = useRef<SVGPathElement>(null),
    truck = useRef<HTMLDivElement>(null);
  const [step, set] = useState(0),
    [photo, select] = useState(0);
  useLayoutEffect(() => {
    // Layout cleanup runs at commit, before a pending frame can use detached refs.
    const el = section.current,
      path = line.current,
      vehicle = truck.current;
    if (!el || !path || !vehicle) return;
    const length = path.getTotalLength();
    let active = true;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      previous = -1;
    const update = () => {
      frame = 0;
      if (
        !active ||
        section.current !== el ||
        line.current !== path ||
        truck.current !== vehicle ||
        !el.isConnected
      )
        return;
      const box = el.getBoundingClientRect();
      const p = reduced.matches
        ? 1
        : Math.max(
            0,
            Math.min(1, -box.top / Math.max(1, box.height - innerHeight)),
          );
      if (previous === p) return;
      previous = p;
      const distance = Math.max(0, Math.min(1, (p - 0.12) / 0.72));
      const point = path.getPointAtLength(distance * length);
      path.style.strokeDashoffset = String(1 - distance);
      vehicle.style.left = point.x / 9.6 + "%";
      vehicle.style.top = point.y / 7.2 + "%";
      el.style.setProperty("--travel", String(distance));
      set(p < 0.12 ? 0 : p < 0.66 ? 1 : p < 0.84 ? 2 : 3);
    };
    function request() {
      if (active && !frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    reduced.addEventListener("change", request);
    return () => {
      active = false;
      window.removeEventListener("scroll", request);
      active = false;
      window.removeEventListener("resize", request);
      reduced.removeEventListener("change", request);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <section id="journey" ref={section} data-step-index={step}>
      <div className="shipment">
        <div className="journey-map" aria-hidden>
          <svg viewBox="0 0 960 720" fill="none" strokeLinejoin="round">
            <path
              d={route}
              stroke="#ffffff9c"
              strokeWidth="3"
              strokeDasharray="5 5"
            />
            <path
              ref={line}
              d={route}
              stroke="currentColor"
              strokeWidth="4"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset="1"
            />
          </svg>
          <div className="waypoint origin">
            A · Mumbai<small>Supplier</small>
          </div>
          <div className="waypoint destination">
            B · Bengaluru<small>Receiver</small>
          </div>
          <div className="freight" ref={truck}>
            {step === 3 ? <Check /> : <Truck />}
          </div>
        </div>
        <div className="manifest">
          <p className="kicker">
            <i /> Shipment demo · Steel offcuts
          </p>
          <h2>
            Mumbai to <br />
            Bengaluru.
          </h2>
          <div className="dispatch-art">
            <img
              src={photo ? "/industry/works.webp" : "/industry/coil.webp"}
              loading="lazy"
              alt={photo ? "Industrial processing facility" : "Steel coil"}
              key={photo}
            />
            <div>
              <span aria-live="polite">0{photo + 1} / 02</span>
              {["Previous", "Next"].map((v, i) => (
                <button
                  key={v}
                  aria-label={v + " photograph"}
                  onClick={() => select(1 - photo)}
                >
                  {i ? <ChevronRight /> : <ChevronLeft />}
                </button>
              ))}
            </div>
          </div>
          <div className="track-bar" />
          <div key={step} className="shipment-copy">
            <h3>
              0{step + 1} / {stages[step][0]}
            </h3>
            <p>{stages[step][1]}</p>
          </div>
          <ol className="sr-only">
            {stages.map(([name, desc]) => (
              <li key={name}>{desc}</li>
            ))}
          </ol>
        </div>
        <small className="terrain-credit">
          Terrain · NASA Earth Observatory
        </small>
      </div>
    </section>
  );
}
