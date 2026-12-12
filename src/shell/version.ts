export const APP_VERSION: string =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.length > 0
    ? __APP_VERSION__
    : '1.0.0';

export function formatAppVersion(version: string = APP_VERSION): string {
  const clean = version.trim();
  if (clean.length === 0) {
    return 'v1.0.0';
  }
  return clean.startsWith('v') ? clean : `v${clean}`;
}
