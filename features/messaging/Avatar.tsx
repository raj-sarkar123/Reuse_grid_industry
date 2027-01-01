import LogoImage from "@/components/LogoImage";
import type { Summary } from "./types";
export function Avatar({ row }: { row: Summary }) {
  const style = "shrink-0 w-10 h-10 rounded-md border border-border";
  return row.logo ? (
    <LogoImage
      src={
        "/api/company-logo/" +
        row.company +
        "?v=" +
        encodeURIComponent(row.logo)
      }
      alt=""
      className={style + " object-contain"}
    />
  ) : (
    <span
      aria-hidden
      className={
        style +
        " grid place-items-center text-primary text-title-md bg-success-container"
      }
    >
      {row.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
