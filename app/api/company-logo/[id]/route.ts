import { z } from "zod";
import { publicClient } from "@/features/company/data";
import { optimizeLogo } from "@/features/company/logo";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  try {
    const { data, error } = await publicClient()
      .storage.from("material-images")
      .download("organizations/" + id + "/logo.webp");
    if (error || !data || data.size > 5242880) throw Error();
    // Treat storage as untrusted even when the caller used the Storage API directly.
    const webp = await optimizeLogo(
      Buffer.from(await data.arrayBuffer()),
      "image/webp",
    );
    return new Response(new Uint8Array(webp), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
