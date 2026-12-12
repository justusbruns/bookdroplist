// Only same-site paths: "/l/abc" yes; "https://evil.example", "//evil.example"
// and "/\evil.example" (browsers read that as "//") no.
export function safeRedirectPath(path: string | null | undefined, fallback = '/mijn'): string {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) {
    return fallback
  }
  return path
}
