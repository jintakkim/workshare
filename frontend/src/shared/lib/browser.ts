// Leaving for a Spring page is a full page load; kept behind one function so tests can watch it.
export function leaveTo(path: string): void {
  window.location.assign(path);
}
