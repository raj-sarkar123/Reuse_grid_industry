"use client";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
export default function Logout() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const sync = () => window.location.replace("/");
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    const channel = new BroadcastChannel("reusegrid-session");
    channel.onmessage = sync;
    window.addEventListener("pageshow", restored);
    return () => {
      channel.close();
      window.removeEventListener("pageshow", restored);
    };
  }, []);
  async function logout() {
    setBusy(true);
    try {
      const result = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!result.ok && (await result.json()).error !== "LOGOUT_FAILED")
        throw Error();
      new BroadcastChannel("reusegrid-session").postMessage("logout");
      window.location.replace(result.ok ? "/" : "/?status=logout-warning");
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }
  return (
    <button
      className="p-2 text-primary text-label-md"
      type="button"
      aria-label="Sign out"
      title="Sign out"
      onClick={logout}
      disabled={busy}
    >
      {failed ? "Retry" : busy ? "…" : <LogOut size={18} />}
    </button>
  );
}
