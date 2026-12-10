export function apiBaseUrl(
  raw = process.env.EXPO_PUBLIC_API_URL,
): string | undefined {
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    const localTestHttp =
      process.env.EXPO_PUBLIC_LOCAL_HTTP === '1' &&
      ['localhost', '127.0.0.1', '10.0.2.2'].includes(url.hostname);
    if (
      url.protocol !== 'https:' &&
      !(
        ((typeof __DEV__ !== 'undefined' && __DEV__) || localTestHttp) &&
        url.protocol === 'http:'
      )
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
