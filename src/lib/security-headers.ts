/**
 * HTTP security headers applied to every response in Next.js.
 *
 * Plain-language summary:
 * - Content-Security-Policy (CSP): tells the browser which scripts, images, and
 *   frames are allowed to load, blocking most injected scripts.
 * - HSTS: tells browsers to always use HTTPS for the next 2 years.
 * - X-Frame-Options: stops other sites from embedding our pages in a hidden
 *   frame (clickjacking defense).
 * - X-Content-Type-Options: stops browsers from guessing file types.
 * - Referrer-Policy: limits what URL details are sent when clicking external links.
 * - Permissions-Policy: turns off browser features this app never uses.
 */
export function buildSecurityHeaders(isProduction: boolean) {
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    // Next.js injects small inline hydration scripts unless per-request nonces are added.
    "script-src 'self' 'unsafe-inline'" + (isProduction ? "" : " 'unsafe-eval'"),
    "connect-src 'self'",
  ].join("; ");

  const headers: Array<{ key: string; value: string }> = [
    { key: "Content-Security-Policy", value: csp },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
    },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];

  if (isProduction) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}
