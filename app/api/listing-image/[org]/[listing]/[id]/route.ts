import { z } from "zod";
import { getServerClient } from "@/lib/supabase/server";
import { privateHeaders } from "@/lib/supabase/session";
import { optimizeImage } from "@/features/company/logo";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ org: string; listing: string; id: string }> },
) {
  const { org, listing, id } = await params;
  const missing = () =>
    new Response(null, { status: 404, headers: privateHeaders });
  if (![org, listing, id].every((x) => z.uuid().safeParse(x).success))
    return missing();
  try {
    const db = await getServerClient();
    const { data } = await db.storage
      .from("material-images")
      .download("listings/" + org + "/" + listing + "/image-" + id + ".webp");
    if (!data || data.size > 5242880) return missing();
    const bytes = await optimizeImage(
      Buffer.from(await data.arrayBuffer()),
      "image/webp",
      new URL(request.url).searchParams.has("thumb") ? 360 : 1600,
    );
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...privateHeaders,
        "Content-Type": "image/webp",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return missing();
  }
}
