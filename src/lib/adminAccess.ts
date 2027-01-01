/**
 * Returns true strictly on the owner's local / AI Studio development builder host,
 * NOT on shared preview URLs (`ais-pre-*`) or public customer domains/devices.
 */
export function isOwnerBuildEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('ais-dev-')
  );
}

/**
 * Strictly restricts both the Admin Dashboard button and the `/admin` portal route
 * to this builder/owner system only. External phones, tablets, and computers never
 * see the button and cannot open the admin portal.
 */
export function isAdminButtonVisibleOnThisDevice(): boolean {
  return isOwnerBuildEnvironment();
}
