import Account from "@/features/account/Account";
export const metadata = { title: "Verify email — REVOLTA" };
export default function Page() {
  return <Account mode="resend" />;
}
