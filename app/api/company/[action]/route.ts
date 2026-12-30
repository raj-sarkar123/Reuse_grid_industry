import { z } from "zod";
import { getServerClient } from "@/lib/supabase/server";
import {
  validatedUser,
  privateHeaders,
  type Client,
} from "@/lib/supabase/session";
import { companyLimit } from "@/lib/security/rate-limit";
import { siteOrigin } from "@/lib/security/origin";
import { photon } from "@/lib/geocoding/photon";
import { geocode, query } from "@/lib/geocoding/geoapify";
import { profileSchema, logoLimit, logoTypes } from "@/features/company/schema";
import { report } from "@/features/company/data";
import { optimizeLogo } from "@/features/company/logo";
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
function ok(data: unknown) {
  return Response.json(data, { headers: privateHeaders });
}
import { read } from "@/lib/security/read";
async function saveLogo(db: Client, body: Buffer, type: string) {
  const { data, error } = await db.rpc("my_organization");
  if (error || !z.uuid().safeParse(data?.id).success)
    return fail("Create your company before uploading a logo.", 403);
  const id: string = data.id;
  let image;
  try {
    image = await optimizeLogo(body, type);
  } catch {
    return fail(
      "Choose a valid, single-frame JPEG, PNG or WebP image up to 16 megapixels.",
    );
  }
  const path = "organizations/" + id + "/logo.webp";
  const upload = await db.storage.from("material-images").upload(path, image, {
    contentType: "image/webp",
    upsert: true,
    cacheControl: "0",
  });
  if (upload.error || upload.data.path !== path) {
    report("storage");
    return fail("Logo upload failed. Retry from your profile.", 503);
  }
  const attach = await db.rpc("attach_company_logo");
  if (attach.error || attach.data !== id) {
    report("attach", attach.error?.code);
    return fail("Logo could not be linked. Retry from your profile.", 503);
  }
  return ok({ id });
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  const { action } = await params;
  if (
    action !== "create" &&
    action !== "update" &&
    action !== "logo" &&
    action !== "geocode"
  )
    return fail("Unknown operation.", 404);
  try {
    if (request.headers.get("origin") !== siteOrigin(request))
      return fail("Reload the page and try again.", 403);
    const type = request.headers.get("content-type")?.split(";")[0] ?? "";
    if (
      action === "logo"
        ? !logoTypes.includes(type)
        : type !== "application/json"
    )
      return fail("Unsupported format.", 415);
    const db = await getServerClient({ writable: true });
    const user = await validatedUser(db);
    if (!user?.email_confirmed_at)
      return fail("Sign in with a verified account.", 401);
    const retry = await companyLimit(action, user.id);
    if (retry)
      return fail(
        "Too many requests. Retry in " + retry + " seconds.",
        429,
        retry,
      );
    const bytes = await read(request, action === "logo" ? logoLimit : 20000);
    if (!bytes) return fail("Upload or form is too large.", 413);
    if (action === "logo") return await saveLogo(db, bytes, type);
    let body: unknown;
    try {
      body = JSON.parse(bytes.toString("utf8"));
    } catch {
      return fail("Invalid request.");
    }
    if (action === "geocode") {
      const parsed = query.safeParse(body);
      if (!parsed.success) return fail("Enter a place or valid coordinates.");
      const key = process.env.GEOAPIFY_API_KEY;
      if (!key && process.env.NODE_ENV !== "development")
        return fail(
          "Address search is not configured. Place a pin or enter coordinates.",
          503,
        );
      const results = key
        ? await geocode(parsed.data, key)
        : await photon(parsed.data);
      return results === null
        ? fail("Search is busy. Try again later.", 429, 60)
        : ok(results);
    }
    const result = profileSchema.safeParse(body);
    if (!result.success)
      return fail("Review your company details and coordinates.");
    const { data, error } = await db.rpc(
      action === "create" ? "create_organization" : "update_organization",
      { profile: result.data },
    );
    if (error || !z.uuid().safeParse(data).success) {
      report(action, error?.code);
      if (error?.code === "23505")
        return fail(
          "A company already exists for this account. Open your dashboard.",
          409,
        );
      if (error?.code === "42501")
        return fail(
          "Only the verified company owner can save this profile.",
          403,
        );
      return fail(
        "Could not save the profile. Check your details and try again.",
        503,
      );
    }
    const membership = await db
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("role", "owner")
      .single();
    if (membership.error || membership.data.organization_id !== data) {
      report("verify-owner");
      return fail(
        "Unable to confirm company ownership. Reload the dashboard.",
        503,
      );
    }
    return ok({ id: data });
  } catch {
    report(action);
    return fail("Service unavailable. Please try again later.", 503);
  }
}
