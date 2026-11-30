// Versioned, so a new photo gets a new address and the long browser cache never shows an old one.
export function employeePhotoUrl(employeeId: number, photoVersion: number): string {
  return `/api/employees/${employeeId}/photo?v=${photoVersion}`;
}
