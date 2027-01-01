"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { units, currencies, pricing } from "@/features/listings/schema";
import {
  labels,
  sorts,
  query,
  href,
  type Results,
  type Filters,
} from "./query";
export default function Controls({
  filters,
  categories,
  children,
}: {
  filters: Filters;
  categories: Results["categories"];
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = href(filters);
  const target = useRef("");
  useEffect(() => {
    if (!pending) target.current = "";
  }, [pending, current]);
  useEffect(() => {
    const reset = () => {
      clearTimeout(timer.current);
      timer.current = undefined;
      setMessage("");
    };
    window.addEventListener("popstate", reset);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("popstate", reset);
    };
  }, []);
  useEffect(() => {
    if (timer.current || !form.current) return;
    const params = new URL(current, window.location.origin).searchParams;
    for (const element of Array.from(form.current.elements)) {
      if (
        (element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement) &&
        element.name
      ) {
        const value =
          params.get(element.name) ?? (element.name === "sort" ? "newest" : "");
        if (element.value !== value) element.value = value;
      }
    }
  }, [current]);
  function apply() {
    clearTimeout(timer.current);
    timer.current = undefined;
    const raw = Object.fromEntries(
      Array.from(new FormData(form.current!).entries()).filter(([, v]) =>
        String(v).trim(),
      ),
    );
    const parsed = query.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setMessage(
        issue.path.length
          ? "Check your search and filter values. Use positive numbers or zero with up to four decimal places."
          : issue.message,
      );
      return;
    }
    setMessage("");
    const url = href(parsed.data);
    if (current !== url && target.current !== url) {
      target.current = url;
      start(() => router.push(url, { scroll: false }));
    }
  }
  function select(
    name: keyof Filters,
    label: string,
    values: Record<string, string>,
    empty: string,
  ) {
    return (
      <label className="text-label-md">
        {label}
        <select
          name={name}
          defaultValue={filters[name] ?? ""}
          className="company-input mt-1"
          onChange={name === "sort" || name === "category" ? apply : undefined}
        >
          {name !== "sort" && <option value="">{empty}</option>}
          {Object.entries(values).map(([key, v]) => (
            <option key={key} value={key}>
              {v}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function pair(prefix: "Qty" | "Price") {
    return (
      <div className="grid grid-cols-2 gap-2">
        {(["min", "max"] as const).map((bound) => {
          const name = (bound + prefix) as keyof Filters;
          return (
            <input
              key={name}
              name={name}
              inputMode="decimal"
              aria-label={
                bound + " " + (prefix === "Qty" ? "quantity" : "price")
              }
              className="company-input"
              placeholder={bound === "min" ? "Min" : "Max"}
              defaultValue={filters[name] ?? ""}
            />
          );
        })}
      </div>
    );
  }
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="grid gap-5 min-w-0"
    >
      {filters.company && (
        <div className="flex items-center gap-3 text-body-sm">
          <input type="hidden" name="company" value={filters.company} />
          <Link
            className="text-primary underline"
            href={"/companies/" + filters.company}
          >
            Selected company
          </Link>
          <Link
            href={href({ ...filters, company: undefined, page: undefined })}
          >
            Remove company filter ×
          </Link>
        </div>
      )}
      <div className="flex flex-col sm:flex-row gap-3 items-end">
        <div className="relative flex items-center flex-1 w-full">
          <Search className="absolute left-4 text-text-muted" size={19} />
          <input
            name="q"
            aria-label="Search materials"
            type="search"
            maxLength={100}
            defaultValue={filters.q ?? ""}
            placeholder="Search materials or grades"
            className="company-input !pl-11 !py-3"
            onChange={() => {
              clearTimeout(timer.current);
              timer.current = setTimeout(apply, 450);
            }}
          />
        </div>
        <div className="w-full sm:w-56">
          {select("sort", "Sort materials", sorts, "")}
        </div>
        <button
          type="submit"
          disabled={pending}
          className="company-button w-full sm:w-auto"
        >
          Search
        </button>
      </div>
      {message && (
        <p className="text-error" role="alert">
          {message}
        </p>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="lg:hidden flex gap-2 items-center text-primary text-label-lg"
      >
        <SlidersHorizontal size={18} /> {open ? "Hide filters" : "Show filters"}
      </button>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside
          className={
            "filter-rail lg:col-span-3 lg:flex flex-col gap-4 bg-surface-card border border-border rounded-md p-5 min-w-0 " +
            (open ? "flex" : "hidden")
          }
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-headline-sm">
              <SlidersHorizontal size={19} className="inline mr-2" />
              Filters
            </h2>
            <Link href="/marketplace" className="text-primary text-label-md">
              Reset all
            </Link>
          </div>
          {select(
            "category",
            "Category",
            Object.fromEntries(categories.map((c) => [c.id, c.name])),
            "All categories",
          )}
          {select("condition", "Condition", labels, "Any condition")}
          {select(
            "pricing",
            "Pricing type",
            Object.fromEntries(
              pricing.map((v) => [
                v,
                v === "contact" ? "Contact for price" : v,
              ]),
            ),
            "Any pricing type",
          )}
          <fieldset className="grid gap-2 min-w-0">
            <legend className="text-label-md mb-1">Pickup location</legend>
            {(["country", "state", "city"] as const).map((name) => (
              <input
                key={name}
                aria-label={name}
                name={name}
                placeholder={
                  name === "state"
                    ? "State or region"
                    : name === "country"
                      ? "Country"
                      : "City"
                }
                maxLength={100}
                className="company-input"
                defaultValue={filters[name] ?? ""}
              />
            ))}
          </fieldset>
          {select(
            "unit",
            "Quantity",
            Object.fromEntries(units.map((x) => [x, x])),
            "All units",
          )}
          {pair("Qty")}
          {select(
            "currency",
            "Price per unit",
            Object.fromEntries(currencies.map((x) => [x, x])),
            "All currencies",
          )}
          {pair("Price")}
          <p className="text-body-sm text-text-secondary">
            Select a currency to compare prices. Choose one unit for
            like-for-like quantities.
          </p>
          <p className="text-label-md text-primary">● Available only</p>
          <button className="company-button" disabled={pending}>
            Apply filters
          </button>
          {message && <p className="text-error text-body-sm">{message}</p>}
        </aside>
        <section
          aria-busy={pending}
          className="lg:col-span-9 min-w-0 grid gap-5"
        >
          {pending && (
            <p role="status" className="text-label-lg text-primary">
              Updating results…
            </p>
          )}
          {children}
        </section>
      </div>
    </form>
  );
}
