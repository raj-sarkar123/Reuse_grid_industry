import { z } from "zod";
import { getServerClient } from "@/lib/supabase/server";
import {
  validatedUser,
  privateHeaders,
  type Client,
} from "@/lib/supabase/session";
import { companyLimit } from "@/lib/security/rate-limit";
import { siteOrigin } from "@/lib/security/origin";
import { read } from "@/lib/security/read";
import { optimizeImage } from "@/features/company/logo";
import { submission, management } from "@/features/listings/schema";
function log(operation: string, code?: string) {
  console.error(
    JSON.stringify({
      feature: "listings",
      operation,
      code: code && /^[A-Z0-9_]{2,25}$/.test(code) ? code : "UNAVAILABLE",
    }),
  );
}
function fail(message: string, status = 400, retry?: number) {
  return Response.json(
    { message },
    {
      status,
      headers: {
        ...privateHeaders,
        ...(retry ? { "Retry-After": String(retry) } : {}),
      },
    },
  );
}
function problem(operation: string, code?: string) {
  log(operation, code);
  if (code === "23505" || code === "40001")
    return fail(
      "This listing changed or was already submitted. Check My Listings before retrying.",
      409,
    );
  if (code === "23503") return fail("Choose an existing category.");
  if (code === "22023")
    return fail(
      "Check the pickup pin and photos. Publishing requires at least one uploaded photo.",
    );
  return fail(
    "Unable to confirm the change. Check My Listings before retrying.",
    503,
  );
}
async function cleanup(
  db: Client,
  failed_batch?: string,
  failed_draft?: string,
) {
  try {
    const { data, error } = await db.rpc("listing_cleanup", {
      failed_batch: failed_batch ?? null,
      failed_draft: failed_draft ?? null,
    });
    if (error || !Array.isArray(data)) throw Error();
    if (!data.length) return true;
    const removed = await db.storage.from("material-images").remove(data);
    if (removed.error) throw Error();
    const check = await db.rpc("listing_cleanup");
    if (check.error || check.data?.length !== 0) throw Error();
    return true;
  } catch {
    log("cleanup");
    return false;
  }
}
async function success(db: Client) {
  return Response.json(
    { pending: !(await cleanup(db)) },
    { headers: privateHeaders },
  );
}
async function save(
  db: Client,
  org: string,
  input: z.infer<typeof submission>,
  files: File[],
) {
  const { profile: p, expected, target, order } = input;
  const { data, error } = await db.rpc("prepare_listing", {
    target,
    expected,
    p,
    incoming: files.length,
  });
  if (error) return problem("prepare", error.code);
  const staged = z
    .object({
      batch: z.uuid(),
      files: z
        .array(z.object({ id: z.uuid(), path: z.string() }))
        .length(files.length),
    })
    .safeParse(data);
  if (!staged.success) return problem("reservation");
  const { batch, files: slots } = staged.data;
  let done = false;
  try {
    for (const [i, file] of files.entries()) {
      const slot = slots[i];
      if (
        slot.path !==
        "listings/" + org + "/" + target + "/image-" + slot.id + ".webp"
      )
        return problem("path");
      let image;
      try {
        image = await optimizeImage(
          Buffer.from(await file.arrayBuffer()),
          file.type,
          1600,
        );
      } catch {
        return fail(
          "Invalid photograph. Use a single-frame JPEG, PNG or WebP up to 5 MB and 16 megapixels.",
        );
      }
      const upload = await db.storage
        .from("material-images")
        .upload(slot.path, image, {
          contentType: "image/webp",
          upsert: false,
          cacheControl: "0",
        });
      if (upload.error || upload.data.path !== slot.path) {
        log("upload");
        return fail(
          "Photo upload failed. No changes published. Retry the save.",
          503,
        );
      }
    }
    let next = 0;
    const photos = order.map((id) => id ?? slots[next++].id);
    const saved = await db.rpc("finish_listing", {
      target,
      expected,
      p,
      token: batch,
      photos,
    });
    if (saved.error || saved.data !== expected + 1)
      return problem("commit", saved.error?.code);
    done = true;
    return await success(db);
  } finally {
    if (!done) await cleanup(db, batch, expected === 0 ? target : undefined);
  }
}
export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== siteOrigin(request))
      return fail("Reload the page and try again.", 403);
    const db = await getServerClient({ writable: true });
    const user = await validatedUser(db);
    if (!user?.email_confirmed_at)
      return fail("Sign in with a verified account.", 401);
    const { data: member, error } = await db
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("role", "owner")
      .maybeSingle();
    if (error) return problem("membership", error.code);
    if (!member) return fail("Company owner required.", 403);
    const limit = async (action: Parameters<typeof companyLimit>[0]) => {
      const wait = await companyLimit(action, user.id);
      return wait
        ? fail(
            "Hourly limit reached. Retry in " + wait + " seconds.",
            429,
            wait,
          )
        : null;
    };
    const type = request.headers.get("content-type") ?? "";
    const json = type.split(";")[0] === "application/json";
    if (!json && !type.startsWith("multipart/form-data;"))
      return fail("Unsupported request.", 415);
    const bytes = await read(request, json ? 2048 : 41 * 1024 * 1024);
    if (!bytes) return fail("Request too large.", 413);
    if (json) {
      const result = management.safeParse(JSON.parse(bytes.toString()));
      if (!result.success) return fail("Invalid request.");
      const action = result.data.action;
      const blocked = await limit(
        action === "delete" ? "listingDelete" : "listingUpdate",
      );
      if (blocked) return blocked;
      if (result.data.action !== "cleanup") {
        const { target, expected } = result.data;
        const change = await db.rpc("manage_listing", {
          target,
          expected,
          new_status: action,
        });
        if (change.error) return problem("manage", change.error.code);
      }
      return await success(db);
    }
    let body: FormData;
    try {
      body = await new Response(new Uint8Array(bytes), {
        headers: { "Content-Type": type },
      }).formData();
    } catch {
      return fail("Invalid form.");
    }
    const parsed = submission.safeParse(
      JSON.parse(String(body.get("payload"))),
    );
    const files = body.getAll("photo");
    if (
      !parsed.success ||
      parsed.data.order.filter((id) => !id).length !== files.length ||
      !files.every(
        (f): f is File =>
          typeof f !== "string" && f.size > 0 && f.size <= 5242880,
      )
    )
      return fail("Check the listing fields and each photo (5 MB maximum).");
    const blocked = await limit(
      parsed.data.expected ? "listingUpdate" : "listingCreate",
    );
    if (blocked) return blocked;
    for (let i = 0; i < files.length; i++) {
      const denied = await limit("listingUpload");
      if (denied) return denied;
    }
    return await save(db, member.organization_id, parsed.data, files);
  } catch (e) {
    if (e instanceof SyntaxError) return fail("Invalid request.");
    return problem("request");
  }
}
