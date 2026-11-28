export function authCallbackFromUrl(href: string) {
  const standard = { flowType: 'pkce' as const, recovery: false, isCallback: false };
  try {
    const url = new URL(href);
    const fragment = new URLSearchParams(url.hash.slice(1));
    const type = fragment.get('type');
    // Los enlaces enviados por Administración usan tokens; el SDK valida su sesión.
    // Los flujos iniciados desde el navegador conservan PKCE.
    const tokenCallback = Boolean(fragment.get('access_token') && fragment.get('refresh_token'))
      && (type === 'recovery' || type === 'invite');
    return {
      flowType: tokenCallback ? 'implicit' as const : 'pkce' as const,
      recovery: tokenCallback && type === 'recovery',
      isCallback: tokenCallback || url.searchParams.has('code') || fragment.has('error'),
    };
  } catch {
    return standard;
  }
}
