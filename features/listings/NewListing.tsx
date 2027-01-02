"use client";
import { fitUploads } from "@/lib/upload-budget";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import LocationPicker from "@/features/company/LocationPicker";
import type { Point } from "@/features/company/schema";
import Photos, { type Photo } from "./Photos";
import {
  fields,
  conditions,
  units,
  currencies,
  pricing,
  statuses,
  photoUrl,
  specLabels,
  type Listing,
  type Fields,
} from "./schema";
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="company-panel">
      <h2 className="border-b border-border pb-3 text-headline-sm">{title}</h2>
      {children}
    </section>
  );
}
function upload(form: FormData, progress: (n: number) => void) {
  return new Promise<{ pending: boolean }>((resolve, reject) => {
    const req = new XMLHttpRequest();
    const uncertain = () =>
      reject(
        Error(
          "Save could not be confirmed. Check My Listings before retrying.",
        ),
      );
    req.open("POST", "/api/listings");
    req.responseType = "json";
    req.timeout = 180000;
    req.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.floor((e.loaded * 100) / e.total));
    };
    req.onerror = req.ontimeout = req.onabort = uncertain;
    req.onload = () => {
      if (req.status === 200 && typeof req.response?.pending === "boolean")
        resolve(req.response);
      else if (req.response?.message) reject(Error(req.response.message));
      else uncertain();
    };
    req.send(form);
  });
}
const grid = "grid gap-4 sm:grid-cols-2";
export default function ListingForm({
  listing: l,
  categories,
  photon,
}: {
  listing?: Listing;
  categories: { id: string; name: string }[];
  photon: boolean;
}) {
  const {
    register,
    setValue,
    watch,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Fields>({
    defaultValues: {
      title: l?.title ?? "",
      description: l?.description ?? "",
      category_id: l?.category_id ?? "",
      condition: l?.condition ?? "unused",
      specifications: l?.specifications ?? {},
      quantity: l?.quantity,
      unit: l?.unit ?? "kg",
      price: l?.price ?? null,
      currency: l?.currency ?? "INR",
      pricing_type: l?.pricing_type ?? "fixed",
      status: l?.status ?? "draft",
      map_visibility: l?.map_visibility ?? "hidden",
      pickup_country: l?.pickup_country ?? "",
      pickup_state: l?.pickup_state ?? "",
      pickup_city: l?.pickup_city ?? "",
    },
  });
  const id = useRef(l?.id);
  const router = useRouter();
  const [leaving, transition] = useTransition();
  const lock = useRef(false);
  const initial = l ? { longitude: l.longitude, latitude: l.latitude } : null;
  const [point, confirm] = useState<Point | null>(initial);
  const [photos, setPhotos] = useState<Photo[]>(
    () =>
      l?.photos.map((id) => ({
        id,
        url: photoUrl(l.organization_id, l.id, id) + "?thumb",
      })) ?? [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState(0);
  const status = watch("status"),
    contact = watch("pricing_type") === "contact";
  const address = watch(["pickup_city", "pickup_state", "pickup_country"])
    .filter(Boolean)
    .join(", ");
  function field(
    name: FieldPath<Fields>,
    label: string,
    kind: "text" | "number" | "area" | readonly string[] = "text",
  ) {
    const props = {
      ...register(
        name,
        kind === "number"
          ? { setValueAs: (v) => (v === "" ? null : Number(v)) }
          : {},
      ),
      className: "company-input mt-1",
      "aria-invalid": !!errors[name],
    };
    return (
      <label key={name} className="text-label-md min-w-0">
        {label}
        {kind === "area" ? (
          <textarea {...props} rows={name === "description" ? 5 : 3} />
        ) : typeof kind === "string" ? (
          <input
            {...props}
            type={kind}
            step={kind === "number" ? "0.0001" : undefined}
          />
        ) : (
          <select {...props} className="company-input mt-1">
            {name === "category_id" ? (
              <>
                <option value="">Choose category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </>
            ) : (
              kind.map((v) => (
                <option key={v} value={v}>
                  {v === "contact" ? "Contact for price" : v}
                </option>
              ))
            )}
          </select>
        )}
        {errors[name] && (
          <span className="block text-error text-body-sm">{errors[name]}</span>
        )}
      </label>
    );
  }
  const submit = handleSubmit(async (values, e) => {
    if (lock.current || leaving) return;
    const intent = (e?.nativeEvent as SubmitEvent)?.submitter?.getAttribute(
      "value",
    );
    const selected =
      intent === "publish"
        ? "available"
        : intent === "draft"
          ? "draft"
          : values.status;
    const parsed = fields.safeParse({
      ...values,
      ...point,
      confirmed: !!point,
      status: selected,
      price: contact ? null : values.price,
    });
    const issues: Record<string, string> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues)
        issues[issue.path.join(".")] = issue.message;
    if (!point) issues.location = "Select and confirm the pickup location.";
    if (!photos.length && selected !== "draft")
      issues.photos = "Add a photograph before publishing.";
    if (!parsed.success || Object.keys(issues).length) {
      setErrors({
        ...issues,
        form:
          issues.location || issues.photos || "Check the highlighted fields.",
      });
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLElement>(
            "[aria-invalid=true], [data-listing-error]",
          )
          ?.scrollIntoView({ block: "center" }),
      );
      return;
    }
    lock.current = true;
    setErrors({});
    setProgress(0);
    try {
      id.current ??= crypto.randomUUID();
      const body = new FormData();
      body.set(
        "payload",
        JSON.stringify({
          target: id.current,
          expected: l?.version ?? 0,
          profile: parsed.data,
          order: photos.map((x) => (x.file ? null : x.id)),
        }),
      );
      const images = await fitUploads(photos.flatMap(x => x.file ? [x.file] : []));
      for (const image of images) body.append("photo", image, "material");
      const { pending } = await upload(body, setProgress);
      transition(() =>
        router.replace("/listings?saved=1" + (pending ? "&pending=1" : "")),
      );
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : "Save failed." });
      lock.current = false;
    }
  });
  return (
    <main className="editor mx-auto w-full max-w-5xl px-gutter-md lg:px-gutter-xl py-8">
      <Link href="/listings" className="text-primary text-label-lg">
        ← My Listings
      </Link>
      <h1 className="mt-4 text-headline-lg">
        {l ? "Edit Material Listing" : "List Your Industrial Material"}
      </h1>
      <p className="mt-2 mb-6 text-text-secondary">
        Describe your material, its availability and where it can be collected.
      </p>
      <form noValidate onSubmit={submit}>
        <fieldset
          disabled={leaving || isSubmitting}
          className="min-w-0 grid gap-6"
        >
          <Panel title="Basic Information">
            {field("title", "Material title")}
            <div className={grid}>
              {field("category_id", "Material category", [])}
              {field("specifications.subcategory", "Subcategory (optional)")}
            </div>
            {field("description", "Description · 10–4,000 characters", "area")}
          </Panel>
          <Panel title="Material Photographs">
            <Photos items={photos} change={setPhotos} />
            {errors.photos && (
              <p data-listing-error className="text-error">
                {errors.photos}
              </p>
            )}
          </Panel>
          <Panel title="Material Specifications">
            {field("condition", "Material condition", conditions)}
            <div className={grid}>
              {(Object.keys(specLabels) as (keyof typeof specLabels)[])
                .slice(1)
                .map((key) =>
                  field(
                    ("specifications." + key) as FieldPath<Fields>,
                    specLabels[key] + " (optional)",
                    "area",
                  ),
                )}
            </div>
          </Panel>
          <Panel title="Quantity & Unit">
            <div className={grid}>
              {field("quantity", "Available quantity", "number")}
              {field("unit", "Unit of measurement", units)}
            </div>
          </Panel>
          <div className={grid}>
            <Panel title="Pricing">
              {field("pricing_type", "Pricing type", pricing)}
              <div className={grid}>
                {!contact && field("price", "Price per unit", "number")}
                {field("currency", "Currency", currencies)}
              </div>
            </Panel>
            <Panel title="Availability">
              {field("status", "Listing status", statuses)}
              <p className="text-body-sm text-text-secondary">
                Only available listings are public. A draft stays private until
                you publish it.
              </p>
            </Panel>
          </div>
          <Panel title="Pickup Address">
            <div className="grid gap-3 sm:grid-cols-3">
              {field("pickup_city", "City")}
              {field("pickup_state", "State or region")}
              {field("pickup_country", "Country")}
            </div>
          </Panel>
          <LocationPicker
            pickup
            photon={photon}
            initial={initial}
            onConfirm={(p) => {
              confirm(p);
              setValue("map_visibility", "hidden");
            }}
            manualAddress={address}
            error={errors.location ?? ""}
          />
          <Panel title="Public pickup location">
            <p className="text-body-sm text-text-secondary">
              City, state and country are visible on available listings. Choose
              whether to share a pin on the product page and global map.
              Changing the pickup pin resets this choice.
            </p>
            <label className="text-label-lg">
              Map visibility
              <select
                className="company-input mt-2"
                {...register("map_visibility")}
              >
                <option value="hidden">Keep coordinates private</option>
                <option value="approximate">
                  Share an approximate pin (rounded to 0.1°)
                </option>
                <option value="exact">
                  I authorize sharing the exact pickup pin publicly
                </option>
              </select>
            </label>
            {point && watch("map_visibility") !== "hidden" && (
              <p>
                Public pin ·{" "}
                {[point.latitude, point.longitude]
                  .map((x) =>
                    watch("map_visibility") === "exact"
                      ? x
                      : (Math.sign(x) * Math.round(Math.abs(x) * 10)) / 10,
                  )
                  .join(", ")}
              </p>
            )}
          </Panel>
          {errors.form && (
            <p role="alert" data-listing-error className="text-error">
              {errors.form}
            </p>
          )}
          {isSubmitting && (
            <div role="status">
              {progress === 100
                ? "Checking photos and saving…"
                : "Uploading " + progress + "%"}
              <progress className="w-full" max="100" value={progress} />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-4 border-t border-border pt-5">
            <Link className="mr-auto text-label-lg" href="/listings">
              Cancel
            </Link>
            <button
              className="rounded border border-border-strong px-4 py-2 text-label-lg"
              type="submit"
              value="draft"
            >
              Save draft
            </button>
            {status === "draft" || status === "available" ? (
              <button type="submit" className="company-button" value="publish">
                {l?.status === "available" && status === "available"
                  ? "Save changes"
                  : "Publish listing"}
              </button>
            ) : (
              <button type="submit" className="company-button">
                Save as {status}
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </main>
  );
}
