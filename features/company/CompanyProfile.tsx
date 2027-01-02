"use client";
import { fitUploads } from "@/lib/upload-budget";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import LogoImage from "@/components/LogoImage";
import { useRef, useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { Building2 } from "lucide-react";
import {
  logoUrl,
  logoLimit,
  logoTypes,
  profileSchema,
  type Point,
  type Company,
} from "./schema";
import LocationPicker from "./LocationPicker";

const fields = {
  name: "Company name",
  industry: "Industry",
  country: "Country",
  state: "State",
  city: "City",
  address: "Full business address (headquarters)",
  description: "Company description",
  website: "Website",
  email: "Business email",
  phone: "Phone number",
};
type Key = keyof typeof fields;
const required = new Set([
  "name",
  "industry",
  "country",
  "state",
  "city",
  "address",
]);
const blank = {
  name: "",
  industry: "",
  country: "",
  state: "",
  city: "",
  address: "",
  description: "",
  website: "",
  email: "",
  phone: "",
  publish_contacts: false,
  publish_headquarters: false,
};
function LogoInput({
  company,
  onFile,
  error,
}: {
  company?: Company;
  onFile: (file?: File) => void;
  error: string;
}) {
  const [preview, setPreview] = useState<string>();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const src = preview || (company && logoUrl(company));
  return (
    <div className="flex items-center gap-4">
      {src ? (
        <LogoImage
          src={src}
          className="w-14 h-14 object-contain rounded border border-border"
          alt="Company logo"
        />
      ) : (
        <Building2
          size={50}
          className="text-primary p-2 bg-surface-subtle rounded shrink-0"
        />
      )}
      <div className="min-w-0">
        <label className="text-label-md">
          Company logo
          {!src && (
            <span className="block text-body-sm text-text-secondary">
              No logo yet. Upload an optional image to replace the building
              icon.
            </span>
          )}
          <input
            type="file"
            className="block my-2 text-body-sm max-w-full file:bg-white file:border file:border-border-strong file:rounded file:px-3 file:py-1.5 file:mr-2"
            accept={logoTypes.join(",")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              onFile(file);
              setPreview(
                file && logoTypes.includes(file.type) && file.size <= logoLimit
                  ? URL.createObjectURL(file)
                  : undefined,
              );
            }}
          />
        </label>
        <p className="text-body-sm text-text-secondary">
          JPEG, PNG or WebP · Up to 5 MB
        </p>
        {error && (
          <p role="alert" className="text-error text-body-sm">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
export default function CompanyProfile({
  company,
  photon = false,
}: {
  company?: Company;
  photon?: boolean;
}) {
  const {
    register,
    handleSubmit,
    watch,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: company
      ? ({
          ...Object.fromEntries(
            Object.keys(fields).map((k) => [k, company[k as Key]]),
          ),
          publish_contacts: company.publish_contacts,
          publish_headquarters: company.publish_headquarters ?? false,
        } as typeof blank)
      : blank,
  });
  const [initial] = useState<Point | null>(() =>
    company
      ? { latitude: company.latitude, longitude: company.longitude }
      : null,
  );
  const [point, setPoint] = useState(initial);
  const [file, setFile] = useState<File>();
  const [fileError, setFileError] = useState("");
  const [error, setFailure] = useState("");
  const [partial, setPartial] = useState(false);
  const [locationError, setLocationError] = useState("");
  const router = useRouter();
  const [leaving, transition] = useTransition();
  const lock = useRef(false);
  function field(name: Key) {
    const props = {
      ...register(name),
      className: "company-input",
      required: required.has(name),
      "aria-invalid": !!errors[name],
    };
    return (
      <label key={name} className="flex flex-col gap-1.5 text-label-md min-w-0">
        <span>
          {fields[name]}
          {required.has(name) && " *"}
        </span>
        {name === "description" ? (
          <textarea rows={4} {...props} />
        ) : (
          <input
            {...props}
            type={
              name === "email"
                ? "email"
                : name === "website"
                  ? "url"
                  : name === "phone"
                    ? "tel"
                    : "text"
            }
            placeholder={name === "website" ? "https://example.com" : undefined}
          />
        )}
        {errors[name] && (
          <span className="text-error text-body-sm" role="alert">
            {errors[name]?.message}
          </span>
        )}
      </label>
    );
  }
  async function save(values: typeof blank) {
    if (lock.current || leaving) return;
    clearErrors();
    setFailure("");
    const result = profileSchema.safeParse({ ...values, ...point });
    setLocationError(
      point ? "" : "Select and confirm the headquarters coordinates.",
    );
    if (!result.success) {
      let first = true;
      const seen = new Set<string>();
      for (const issue of result.error.issues) {
        const name = issue.path[0] as Key;
        if (!Object.hasOwn(fields, name) || seen.has(name)) continue;
        seen.add(name);
        setError(name, { message: issue.message }, { shouldFocus: first });
        first = false;
      }
    }
    if (!result.success || fileError || !point) {
      setFailure(
        point
          ? "Review the highlighted fields."
          : "Review the highlighted fields and confirm the map location.",
      );
      return;
    }
    lock.current = true;
    let saved = false;
    try {
      const [logo] = file ? await fitUploads([file]).catch((e:Error) => {setFailure(e.message);return [];}) : [];
      if(file && !logo) return;
      const response = await fetch(
        "/api/company/" + (company ? "update" : "create"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(result.data),
          signal: AbortSignal.timeout(30000),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.id) {
        setFailure(data.message || "Unable to save. Please try again.");
        return;
      }
      saved = true;
      if (logo) {
        const upload = await fetch("/api/company/logo", {
          method: "POST",
          headers: { "Content-Type": logo.type },
          body: logo,
          signal: AbortSignal.timeout(30000),
        });
        if (!upload.ok) {
          setPartial(true);
          setFailure(
            (await upload.json()).message || "Unable to upload the logo.",
          );
          return;
        }
      }
      transition(() => {
        if (company && location.search === "?saved=1") router.refresh();
        else
          router.replace(
            company ? "/company/profile?saved=1" : "/dashboard?status=created",
          );
      });
    } catch {
      setPartial(saved);
      setFailure(
        saved
          ? "The logo upload was interrupted."
          : "Could not confirm the save. Check your connection and reload the dashboard before retrying.",
      );
    } finally {
      lock.current = false;
    }
  }
  const address = watch(["address", "city", "state", "country"])
    .filter(Boolean)
    .join(", ");
  return (
    <form
      data-profile=""
      aria-busy={leaving || isSubmitting}
      method="post"
      noValidate
      onSubmit={handleSubmit(save)}
      className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
    >
      <fieldset
        disabled={leaving || isSubmitting || partial}
        className="company-panel"
      >
        <div className="border-b border-border pb-3">
          <h2 className="text-headline-sm">Company Profile Details</h2>
          <p className="text-body-sm text-text-secondary">
            Use the same company to buy and sell. Required fields are marked *.
          </p>
        </div>
        <LogoInput
          company={company}
          error={fileError}
          onFile={(f) => {
            setFile(f);
            setFileError(
              f &&
                (!logoTypes.includes(f.type) || f.size > logoLimit || !f.size)
                ? "Choose a JPEG, PNG or WebP up to 5 MB."
                : "",
            );
          }}
        />
        <div className="grid sm:grid-cols-2 gap-4">
          {field("name")}
          {field("industry")}
        </div>
        {field("description")}
        {field("website")}
        <div className="grid sm:grid-cols-2 gap-4">
          {field("email")}
          {field("phone")}
        </div>
        <label className="flex items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            {...register("publish_contacts")}
            className="text-primary rounded-sm"
          />
          Show my business email and phone on the public profile
        </label>
        <div className="grid sm:grid-cols-3 gap-4">
          {field("country")}
          {field("state")}
          {field("city")}
        </div>
        {field("address")}
        <label className="flex items-start gap-2 text-body-sm">
          <input
            type="checkbox"
            {...register("publish_headquarters")}
            className="mt-1 text-primary rounded-sm"
          />
          <span>
            Show our approximate headquarters on the public Explore map
            <span className="block text-text-secondary">
              The pin uses coordinates rounded to 0.1°. Your street address and
              exact pin stay private.
            </span>
          </span>
        </label>
      </fieldset>
      <LocationPicker
        photon={photon}
        initial={initial}
        manualAddress={address}
        error={locationError}
        onConfirm={(p) => {
          setPoint(p);
          if (p) setLocationError("");
        }}
      />
      <div
        className="sticky bottom-0 z-30 lg:col-span-2 flex flex-wrap items-center justify-end gap-3 bg-surface-card border border-border rounded-md p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-md"
      >
        {error && (
          <p role="alert" className="text-error text-body-md mr-auto">
            {partial && "Company saved. "}
            {error}
          </p>
        )}
        {partial ? (
          <Link className="company-button" href="/company/profile">
            Reopen profile to retry logo
          </Link>
        ) : (
          <>
            {company && (
              <Link href="/dashboard" className="text-label-lg">
                Cancel
              </Link>
            )}
            <button
              disabled={leaving || isSubmitting}
              className="company-button flex-1 sm:flex-none"
              type="submit"
            >
              {isSubmitting || leaving
                ? "Saving…"
                : company
                  ? "Save changes"
                  : "Save company profile"}
            </button>
          </>
        )}
      </div>
    </form>
  );
}
