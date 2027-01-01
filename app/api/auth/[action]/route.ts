import { schemas } from "@/features/account/validation";
import { failure, logout, perform } from "@/lib/auth/operations";
import { throttle, reserveResend } from "@/lib/security/rate-limit";
import { siteOrigin } from "@/lib/security/origin";
async function readPayload(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(8192);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > bytes.length) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, length);
    length += value.length;
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        bytes.subarray(0, length),
      ),
    );
  } catch {
    return null;
  }
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    const origin = siteOrigin(request);
    if (
      request.headers.get("origin") !== origin ||
      request.headers.get("content-type")?.split(";")[0] !== "application/json"
    )
      return failure("FORBIDDEN", 403);
    const { action } = await params;
    if (action === "logout") return await logout();
    if (!Object.hasOwn(schemas, action)) return failure("INVALID_INPUT", 404);
    const mode = action as keyof typeof schemas;
    if (Number(request.headers.get("content-length")) > 8192)
      return failure("INVALID_INPUT", 413);
    const parsed = schemas[mode].safeParse(await readPayload(request));
    const email =
      parsed.success && "email" in parsed.data ? parsed.data.email : undefined;
    const {wait,cooldown} = mode === "resend"
      ? await reserveResend(request.headers,email)
      : {wait:await throttle(mode,request.headers,email),cooldown:0};
    if (wait) return failure("RATE_LIMIT_EXCEEDED",429,wait);
    if (!parsed.success) return failure("INVALID_INPUT");
    const until = Date.now() + cooldown * 1000;
    const response = await perform(mode,parsed.data,origin);
    if (cooldown) {
      const remaining = Math.ceil((until-Date.now())/1000);
      if (remaining > 0) response.headers.set("X-Resend-Cooldown",String(remaining));
    }
    return response;
  } catch {
    return failure("UNAVAILABLE", 503);
  }
}
