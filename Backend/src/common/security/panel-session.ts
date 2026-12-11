export function isAdminPath(path: string): boolean {
  return /^\/api\/v1\/(?:admin(?:\/|$)|auth\/admin(?:\/|$))/.test(path);
}
export function sessionCookieName(production: boolean, admin: boolean): string {
  return `${production ? '__Host-' : ''}${admin ? 'admin-sid' : 'sid'}`;
}
