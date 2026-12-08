export function apiBaseUrl(
  raw = process.env.EXPO_PUBLIC_API_URL,
): string | undefined {
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    if (
      url.protocol !== 'https:' &&
      !(typeof __DEV__ !== 'undefined' && __DEV__ && url.protocol === 'http:')
    ) {
      return undefined;
    }
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/'
    )
      return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}
