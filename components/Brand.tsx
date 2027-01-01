import Link from "next/link";
export default function Brand() {
  return (
    <Link
      aria-label="ReUseGrid home"
      href="/"
      className="wordmark flex items-center gap-2 shrink-0"
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
      >
        <rect
          width="28"
          height="28"
          rx="6"
          fill="currentColor"
          className="text-primary"
        ></rect>
        <path d="M8 9H15V16H8V9Z" stroke="#FFFFFF" strokeWidth="1.75"></path>
        <path
          d="M13 12H20V19H13V12Z"
          stroke="currentColor"
          className="text-accent"
          strokeWidth="1.75"
        ></path>
      </svg>
      <span className="font-headline text-headline-sm text-on-surface">
        ReUseGrid
      </span>
    </Link>
  );
}
