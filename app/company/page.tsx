import { redirect } from "next/navigation";
import { workspace } from "@/features/company/data";
export default async function Page() {
  await workspace("/company");
  redirect("/company/profile");
}
