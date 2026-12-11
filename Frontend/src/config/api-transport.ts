// Browser requests stay on the frontend host, where session cookies are first-party.
// Server catalog reads go directly to the configured backend and never forward cookies.
export function apiTransportBaseUrl(
  apiUrl: string | undefined,
  browser: boolean,
): string | undefined {
  return apiUrl ? (browser ? '/api/v1/' : `${apiUrl.replace(/\/$/, '')}/`) : undefined;
}
