export function getSiteHostPermissionPatterns(hostname: string): string[] {
  const normalizedHostname = hostname.trim().toLowerCase();
  const url = new URL(`https://${normalizedHostname}/`);
  if (
    normalizedHostname.length === 0 ||
    url.hostname !== normalizedHostname ||
    url.username ||
    url.password ||
    url.port
  ) {
    throw new Error("Cannot request site access for an invalid hostname.");
  }
  return [`http://${url.hostname}/*`, `https://${url.hostname}/*`];
}

export async function requestSiteStyleAccess(
  hostname: string,
): Promise<boolean> {
  return chrome.permissions.request({
    origins: getSiteHostPermissionPatterns(hostname),
  });
}
