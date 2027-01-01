import type { Listing } from "../listings/schema";
export type Material = Pick<
  Listing,
  | "id"
  | "title"
  | "category"
  | "slug"
  | "quantity"
  | "unit"
  | "currency"
  | "price"
  | "pricing_type"
> & { seller: string; sellerId: string; image: string | null };
export type Summary = {
  id: string;
  name: string;
  company: string;
  logo: string | null;
  subject: string;
  status: "open" | "closed" | "archived";
};
export type Row = Summary & {
  title: string;
  activity: string;
  unread: number;
  preview: string;
};
export type Message = {
  id: string;
  seq: number;
  sender: string;
  body: string;
  subject: string | null;
  quantity: number | null;
  unit: string | null;
  created_at: string;
};
export type Thread = Summary & {
  ownName: string;
  mine: string;
  material: Material;
  available: boolean;
  messages: Message[];
  latest: number;
  read: number;
  peerRead: number;
};
export type Signal = {
  continuous?: boolean;
  seq?: number;
  kind: "count" | "ready" | "change" | "offline" | "message" | "typing";
  id?: string;
  count?: number;
  activity?: string;
  unread?: number;
  peerRead?: number;
  read?: number;
};
