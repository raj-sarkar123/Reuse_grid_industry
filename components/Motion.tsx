"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { animate, inView } from "framer-motion";

export default function Motion() {
  const path = usePathname();
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const bar = document.querySelector<HTMLElement>(".site-bar[data-home]");
    const update = () => {
      if (!bar) return;
      bar.toggleAttribute("data-solid", scrollY > window.innerHeight * 0.65);
      bar.style.setProperty("--brand-offset", -Math.min(Math.max(scrollY, 0), 180) + "px");
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    const animations = new Set<ReturnType<typeof animate>>();
    const stop = inView(
      "[data-reveal]",
      (node) => {
        if (reduced.matches || node.getBoundingClientRect().top < 0) return;
        const children = node.querySelectorAll<HTMLElement>("[data-step]");
        const list = children.length
          ? Array.from(children)
          : [node as HTMLElement];
        list.forEach((element, i) => {
          const animation = animate(
            element,
            {
              opacity: [0, 1],
              transform: ["translateY(22px)", "translateY(0)"],
            },
            {
              duration: 0.62,
              delay:
                Math.min(i, 5) *
                (node.matches(".editorial-heading") ? 0.16 : 0.065),
              ease: [0.2, 0.75, 0.2, 1],
            },
          );
          animations.add(animation);
          animation.then(() => animations.delete(animation));
        });
      },
      { margin: "0px 0px -5% 0px" },
    );
    const finish = () => animations.forEach((a) => a.complete());
    reduced.addEventListener("change", finish);
    return () => {
      stop();
      finish();
      reduced.removeEventListener("change", finish);
      window.removeEventListener("scroll", update);
    };
  }, [path]);
  return null;
}
