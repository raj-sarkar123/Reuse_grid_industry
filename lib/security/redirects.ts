export function protectedPath(path: string) {
  return /^\/(dashboard|onboarding|company|listings|account|messages)(?:\/|$)/.test(
    path,
  );
}
export function destination(input: unknown) {
  if (
    typeof input === "string" &&
    input.length <= 1024 &&
    !/[\\#\s\x00-\x1f]/.test(input)
  ) {
    const path = input.split("?")[0];
    if (
      protectedPath(path) &&
      /^\/[a-zA-Z0-9_/-]+$/.test(path) &&
      !path.includes("//")
    )
      return input;
  }
  return "/dashboard";
}
