"use client";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { useState, useEffect } from "react";
import { logoLimit, logoTypes } from "@/features/company/schema";
export type Photo = { id: string; url: string; file?: File };
function Preview({ photo }: { photo: Photo }) {
  const [url, setUrl] = useState(photo.url);
  useEffect(() => {
    if (!photo.file) return;
    const local = URL.createObjectURL(photo.file);
    setUrl(local);
    return () => URL.revokeObjectURL(local);
  }, [photo]);
  return url ? (
    <img
      src={url}
      loading="lazy"
      alt="Material preview"
      className="aspect-[4/3] w-full object-cover"
    />
  ) : null;
}
export default function Photos({
  items,
  change,
}: {
  items: Photo[];
  change: (next: Photo[]) => void;
}) {
  const [error, setError] = useState("");
  function move(i: number, j: number) {
    const copy = items.slice();
    copy.splice(j, 0, ...copy.splice(i, 1));
    change(copy);
  }
  return (
    <div className="grid gap-4">
      <p className="text-body-sm text-text-secondary">
        Use 1–8 photos to publish. Drafts can have none. The first photo is the
        cover.
      </p>
      {items.length < 8 && (
        <label className="cursor-pointer grid place-items-center gap-2 rounded border-2 border-dashed border-border-strong p-6 text-primary hover:bg-surface-subtle focus-within:ring-2">
          <ImagePlus />
          <span className="text-label-lg">
            Choose photos · {items.length}/8
          </span>
          <span className="text-body-sm text-text-secondary">
            JPEG, PNG or WebP · 5 MB each · 16 MP maximum
          </span>
          <input
            className="sr-only"
            type="file"
            accept={logoTypes.join(",")}
            multiple
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length + items.length > 8)
                return setError("Choose at most eight photos.");
              if (
                files.some(
                  (f) =>
                    !logoTypes.includes(f.type) ||
                    !f.size ||
                    f.size > logoLimit,
                )
              )
                return setError("Choose JPEG, PNG or WebP photos up to 5 MB.");
              setError("");
              change([
                ...items,
                ...files.map((file) => ({
                  id: crypto.randomUUID(),
                  file,
                  url: "",
                })),
              ]);
            }}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, i) => (
          <div
            key={item.id}
            className="rounded border border-border overflow-hidden relative"
          >
            <Preview photo={item} />
            {!i && (
              <span className="absolute top-2 left-2 bg-navy text-white rounded px-2 text-label-md">
                Primary
              </span>
            )}
            <div className="flex justify-around p-1 text-primary">
              {[
                {
                  icon: ArrowLeft,
                  label: "Move left",
                  disabled: i === 0,
                  run: () => move(i, i - 1),
                },
                {
                  icon: ArrowRight,
                  label: "Move right",
                  disabled: i === items.length - 1,
                  run: () => move(i, i + 1),
                },
                {
                  icon: Star,
                  label: "Make primary",
                  disabled: i === 0,
                  run: () => move(i, 0),
                },
                {
                  icon: Trash2,
                  label: "Remove",
                  disabled: false,
                  run: () => {
                    setError("");
                    change(items.filter((x) => x !== item));
                  },
                },
              ].map(({ icon: Icon, label, disabled, run }) => (
                <button
                  key={label}
                  type="button"
                  title={label}
                  aria-label={label + " photo " + (i + 1)}
                  className="p-2 disabled:opacity-30"
                  disabled={disabled}
                  onClick={run}
                >
                  <Icon size={17} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
