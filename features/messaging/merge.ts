import type { Message } from "./types";
export function merge(history: Message[], page: Message[]) {
  return Array.from(
    new Map(
      [...history, ...page].map((message) => [message.id, message]),
    ).values(),
  ).sort((a, b) => a.seq - b.seq);
}
