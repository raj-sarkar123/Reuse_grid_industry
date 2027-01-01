import { z } from "zod";
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Enter a message or subject.")
    .max(max)
    .refine((s) => !s.includes("\0"), "Remove invalid characters.");
const id = z.uuid(),
  seq = z.int().positive();
const send = { body: text(5000), request_id: id };
export const inquiry = z.strictObject({
  action: z.literal("inquiry"),
  ...send,
  listing: id,
  subject: text(160),
  quantity: z
    .string()
    .trim()
    .regex(
      /^\d{1,12}(\.\d{1,4})?$/,
      "Enter a positive quantity with up to four decimals.",
    )
    .refine(
      (s) => Number(s) > 0 && Number(s) <= 999999999999,
      "Enter a positive quantity.",
    )
    .optional(),
});
export const reply = z.strictObject({
  action: z.literal("reply"),
  ...send,
  thread: id,
});
export const command = z.discriminatedUnion("action", [
  inquiry,
  reply,
  z.strictObject({
    action: z.literal("inbox"),
    search: z.string().trim().max(100),
    cursor: z
      .strictObject({ activity: z.iso.datetime({ offset: true }), id })
      .optional(),
  }),
  z
    .strictObject({
      action: z.literal("history"),
      thread: id,
      older: seq.optional(),
      newer: z.int().nonnegative().optional(),
    })
    .refine((x) => x.older === undefined || x.newer === undefined),
  z.strictObject({ action: z.literal("seen"), thread: id, seen: seq }),
]);
export type Command = z.infer<typeof command>;
