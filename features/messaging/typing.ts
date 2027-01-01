import "server-only";
import { createHmac } from "node:crypto";

// Only server endpoints resolve this short-lived signal's destination.
// No organization, conversation, draft or sender data goes in the broadcast.
export function typingTopic(thread: string, recipient: string) {
  const key = process.env.AUTH_SECRET;
  if (!key) return null;
  return (
    "pulse-" +
    createHmac("sha256", key)
      .update("typing/v1/" + thread + "/" + recipient)
      .digest("hex")
  );
}
