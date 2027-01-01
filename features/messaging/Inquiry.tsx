"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, X } from "lucide-react";
import MaterialCard from "./MaterialCard";
import type { Material } from "./types";
import { inquiry } from "./schema";
import { useSubmit } from "./client";
export default function Inquiry({
  item,
  access,
}: {
  item: Material;
  access: "guest" | "setup" | "self" | "ready" | "demo";
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    router = useRouter();
  const [error, fail] = useState(""),
    [done, finish] = useState(false);
  const { busy, error: problem, send } = useSubmit();
  if (access === "demo" || access === "self")
    return (
      <p className="text-body-sm text-text-secondary">
        {access === "demo"
          ? "Demo supplier · Inquiries are unavailable."
          : "This listing belongs to your company."}
      </p>
    );
  return (
    <>
      <button
        className="company-button flex items-center justify-center gap-2"
        onClick={() => dialog.current?.showModal()}
      >
        <Mail size={18} />
        Contact Seller
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="inquiry-heading"
        data-inquiry=""
        className="m-auto p-0 rounded-md w-[min(94vw,34rem)] max-h-[92dvh] overflow-auto backdrop:bg-navy/50 bg-surface-card text-on-surface"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="grid gap-4 p-5 sm:p-6">
          <div className="flex justify-between items-center">
            <h2 id="inquiry-heading" className="text-headline-sm">
              Contact Seller
            </h2>
            <button
              disabled={busy}
              aria-label="Close inquiry"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <MaterialCard item={item} compact />
          {access === "guest" ? (
            <Link href="/login" className="company-button text-center">
              Sign in to send an inquiry
            </Link>
          ) : access === "setup" ? (
            <Link
              className="company-button text-center"
              href="/onboarding/company"
            >
              Complete your company profile
            </Link>
          ) : (
            <form
              className="grid gap-4 text-label-md"
              onSubmit={async (e) => {
                e.preventDefault();
                fail("");
                const data = new FormData(e.currentTarget);
                const input = {
                  action: "inquiry" as const,
                  listing: item.id,
                  subject: String(data.get("subject")).trim(),
                  body: String(data.get("body")).trim(),
                  quantity: String(data.get("quantity")).trim() || undefined,
                };
                const checked = inquiry.safeParse({
                  ...input,
                  request_id: crypto.randomUUID(),
                });
                if (!checked.success)
                  return fail(checked.error.issues[0].message);
                const id = await send(input);
                if (id) {
                  finish(true);
                  router.push("/messages/" + id);
                }
              }}
            >
              <label>
                Subject
                <input
                  name="subject"
                  required
                  className="company-input mt-1"
                  maxLength={160}
                  defaultValue={"Inquiry · " + item.title}
                />
              </label>
              <label>
                Required quantity ({item.unit}) · Optional
                <input
                  name="quantity"
                  inputMode="decimal"
                  className="company-input mt-1"
                  placeholder="Leave blank for a general inquiry"
                />
              </label>
              <label>
                Message
                <textarea
                  className="company-input mt-1"
                  name="body"
                  rows={4}
                  required
                  maxLength={5000}
                  placeholder="Ask about availability, specifications or pickup arrangements…"
                />
              </label>
              {(error || problem) && (
                <p role="alert" className="text-error">
                  {error || problem}
                </p>
              )}
              <button className="company-button" disabled={busy || done}>
                {done
                  ? "Inquiry sent · Opening conversation…"
                  : busy
                    ? "Sending…"
                    : "Send Inquiry"}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
