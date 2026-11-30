// Leaving for a Spring page is a full page load; kept behind one function so tests can watch it.
export function leaveTo(path: string): void {
  window.location.assign(path);
}

// Only a path on this site is followed after signing in, so a crafted link cannot send someone elsewhere.
export function getSafeReturnPath(value: string | undefined): string | undefined {
  if (value === undefined || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/login")) {
    return undefined;
  }
  return value;
}
