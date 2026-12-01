const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

/** The map writer may only be called by this dev server's own page, on this machine. */
export function isAllowedDevWrite(headers) {
  const { host, origin } = headers
  if (!host || !origin || !(headers["content-type"] ?? "").startsWith("application/json")) {
    return false
  }
  try {
    const page = new URL(origin)
    return page.host === host && LOCAL_HOSTS.has(page.hostname)
  } catch {
    return false
  }
}
