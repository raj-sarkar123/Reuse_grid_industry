import Account from "@/features/account/Account";
export const metadata = { title: "Verify email — ReUseGrid" };
export default function Page() {
  return <Account mode="resend" />;
}
