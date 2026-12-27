function resolveCookieDomain(cookieDomain: string | undefined) {
  const domain = cookieDomain?.replace(/^\./, '').toLowerCase()
  if (!domain || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(domain) || typeof location === 'undefined') return
  const host = location.hostname
  return host === domain || host.endsWith('.' + domain) ? domain : undefined
}

export function readPreferenceCookie(key: string, cookieDomain: string | undefined): string | null {
  if (!resolveCookieDomain(cookieDomain)) return null
  try {
    const prefix = encodeURIComponent(key) + '='
    const cookie = document.cookie.split(';').map(part => part.trim()).find(part => part.startsWith(prefix))
    return cookie === undefined ? null : decodeURIComponent(cookie.slice(prefix.length))
  } catch {
    return null
  }
}

export function writePreferenceCookie(key: string, value: string, cookieDomain: string | undefined): void {
  const domain = resolveCookieDomain(cookieDomain)
  if (!domain) return
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; Domain=${domain}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
  } catch {
    // Browser policy can block cookies independently of local storage.
  }
}
