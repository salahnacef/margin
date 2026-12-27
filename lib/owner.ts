// Stable IDs never depend on the email address or verification status.
export function managedOwner(id: string) {
  return "neon:" + id;
}
