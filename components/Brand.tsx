import Link from "next/link";
export default function Brand() {
  return (
    <Link href="/" aria-label="REVOLTA home" className="wordmark">
      <span className="sr-only">REVOLTA</span>
    </Link>
  );
}
