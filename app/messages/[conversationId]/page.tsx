import { MessagesPage } from "@/features/messaging/MessagesPage";
import { notFound } from "next/navigation";
import { z } from "zod";
export const metadata = { title: "Material conversation — ReUseGrid" };
export default async function Page({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  if (!z.uuid().safeParse(conversationId).success) notFound();
  return <MessagesPage thread={conversationId} />;
}
