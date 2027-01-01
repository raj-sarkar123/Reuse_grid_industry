import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
const occasional =
  process.env.NODE_ENV === "development" && !process.env.GEOAPIFY_API_KEY;
function perMinute(
  key: string,
  fallback: number,
  ceiling = 300,
): [number, number] {
  const value = Number(process.env[key]);
  return [
    Number.isSafeInteger(value) && value > 0
      ? Math.min(value, ceiling)
      : fallback,
    60,
  ];
}
export const limits = {
  inquiry: perMinute("INQUIRY_PER_MINUTE", 5, 5),
  reply: perMinute("MESSAGE_PER_MINUTE", 20, 20),
  inbox: perMinute("INBOX_PER_MINUTE", 30),
  history: perMinute("MESSAGE_HISTORY_PER_MINUTE", 90),
  seen: perMinute("MESSAGE_READ_PER_MINUTE", 90),
  typing: perMinute("MESSAGE_TYPING_PER_MINUTE",30),
  stream: perMinute("MESSAGE_STREAM_PER_MINUTE", 30),
  dashboard: [60, 60],
  activity: [30, 60],
  marketplace: [30, 60],
  marketCategories: [30, 60],
  marketDetail: [60, 60],
  listingCreate: [10, 3600],
  listingUpdate: [30, 3600],
  listingDelete: [10, 3600],
  listingUpload: [10, 3600],
  login: [5, 60],
  signup: [5, 3600],
  forgot: [3, 900],
  resend: [3, 900],
  reset: [5, 900],
  create: [3, 3600],
  update: [20, 3600],
  logo: [10, 3600],
  geocode: [
    Math.min(
      60,
      Math.max(1, parseInt(process.env.GEOCODE_PER_MINUTE || "20", 10) || 20),
    ),
    60,
  ],
  geoBurst: occasional ? [1, 2] : [2, 1],
  geoDaily: occasional ? [30, 86400] : [1400, 86400],
} as const;
type Action = keyof typeof limits;
const local = new Map<string, number[]>();
export function developmentLimit(
  id: string,
  max: number,
  seconds: number,
  now = Date.now(),
) {
  if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test")
    throw Error("Development only");
  if (local.size > 5000)
    for (const [k, times] of local)
      if (times.at(-1)! < now - 86400000) local.delete(k);
  const hits = (local.get(id) ?? []).filter((x) => x > now - seconds * 1000);
  if (hits.length >= max)
    return Math.ceil((hits[0] + seconds * 1000 - now) / 1000);
  local.set(id, [...hits, now]);
  return 0;
}
export function clientIp(headers: Headers) {
  const trusted = process.env.AUTH_TRUSTED_IP_HEADER;
  if (!trusted && process.env.NODE_ENV === "development") return "local";
  if (!trusted || !/^[-a-z0-9]+$/i.test(trusted))
    throw Error("Missing trusted proxy");
  const ip = headers.get(trusted)?.trim();
  if (!ip || !isIP(ip)) throw Error("Missing IP");
  return isIP(ip) === 6 ? new URL("http://[" + ip + "]").hostname : ip;
}
export async function throttle(
  action: Action,
  headers: Headers,
  email?: string,
) {
  return limitKeys(action, [
    "ip:" + clientIp(headers),
    ...(email ? ["account:" + email] : []),
  ]);
}
export async function companyLimit(
  action:
    | "inquiry"
    | "reply"
    | "inbox"
    | "history"
    | "seen"
    | "typing"
    | "stream"
    | "dashboard"
    | "activity"
    | "listingCreate"
    | "listingUpdate"
    | "listingDelete"
    | "listingUpload"
    | "create"
    | "update"
    | "logo"
    | "geocode",
  userId: string,
) {
  const wait = await limitKeys(action, ["user:" + userId]);
  if (wait || action !== "geocode") return wait;
  return providerBudget();
}
async function providerBudget() {
  return (
    (await limitKeys("geoBurst", ["provider"])) ||
    (await limitKeys("geoDaily", ["provider"]))
  );
}
async function limitKeys(action: Action, keys: string[]) {
  const [max, seconds] = limits[action];
  const url = process.env.UPSTASH_REDIS_REST_URL,
    token = process.env.UPSTASH_REDIS_REST_TOKEN;
  const dev = process.env.NODE_ENV === "development" && !url && !token;
  const secret = process.env.AUTH_SECRET || (dev ? "development" : undefined);
  if (
    !secret ||
    (!dev && (!url?.startsWith("https://") || !token || secret.length < 32))
  )
    throw Error("Rate limiter unavailable");
  const limiter = dev
    ? null
    : new Ratelimit({
        redis: new Redis({ url: url!, token: token!, retry: false }),
        prefix: "reusegrid:" + action,
        limiter: Ratelimit.slidingWindow(max, `${seconds} s`),
        timeout: 2500,
      });
  for (const key of keys) {
    const id = createHmac("sha256", secret).update(key).digest("hex");
    if (!limiter) {
      const wait = developmentLimit(action + id, max, seconds);
      if (wait) return wait;
      continue;
    }
    const result = await limiter.limit(id);
    if (result.reason === "timeout") throw Error("Rate limiter unavailable");
    if (!result.success)
      return Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
  }
  return 0;
}
