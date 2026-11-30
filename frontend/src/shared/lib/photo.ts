import { API_ORIGIN } from "@/shared/api";

// Versioned, so a new photo gets a new address and the long browser cache never shows an old one.
export function employeePhotoUrl(employeeId: number, photoVersion: number): string {
  return `${API_ORIGIN}/employees/${employeeId}/photo?v=${photoVersion}`;
}
