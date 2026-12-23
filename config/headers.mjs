const SEO_FILE_HEADERS = [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }];

const SITEMAP_PATHS = ['/sitemap.xml', '/default-sitemap.xml', '/accounts-sitemap.xml'];

// Security headers applied to every route (pages, APIs, and sitemaps).
// Note: `withBotId` in `next.config.mjs` appends its own `X-Frame-Options: SAMEORIGIN` and
// `Content-Security-Policy: frame-ancestors 'self'` rule for the BotID challenge path after
// `buildHeaders()`, so BotID's same-origin challenge iframe keeps working when enabled.
const BASE_SECURITY_HEADERS = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
    { key: 'X-Frame-Options', value: 'DENY' },
];

// Exclude `/api/metadata/proxy` from the app CSP so its route handler's stricter sandboxed CSP
// (`sandbox; default-src 'none'; ...`) is never overridden or weakened.
const APP_CSP_SOURCE = '/((?!api/metadata/proxy(?:/|$)).*)';

/**
 * Builds the application Content-Security-Policy header value.
 *
 * - `script-src`: Next.js statically rendered pages emit inline hydration scripts and inline
 *   analytics snippets without per-request nonces, so `'unsafe-inline'` is required; `'unsafe-eval'`
 *   is allowed only in development for Next.js fast refresh.
 * - `connect-src`: allows `'self'`, HTTPS/WSS (default Ambient RPC, user-supplied custom HTTPS/WSS
 *   RPCs, Sentry, GitHub raw, analytics), and loopback HTTP/WS for local validators while blocking
 *   arbitrary remote plaintext HTTP endpoints.
 *
 * @param {{ isDevelopment?: boolean }} [options]
 * @returns {string}
 */
export function buildContentSecurityPolicy({ isDevelopment = process.env.NODE_ENV === 'development' } = {}) {
    const scriptSrc = [
        "'self'",
        "'unsafe-inline'",
        ...(isDevelopment ? ["'unsafe-eval'"] : []),
        'https://www.googletagmanager.com',
        'https://va.vercel-scripts.com',
    ].join(' ');

    return [
        "default-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
        `script-src ${scriptSrc}`,
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self' data:",
        "img-src 'self' data: blob: https:",
        "connect-src 'self' https: wss: http://localhost:* http://127.0.0.1:* http://[::1]:* ws://localhost:* ws://127.0.0.1:* ws://[::1]:*",
        "frame-src 'self' https://www.googletagmanager.com",
        "worker-src 'self' blob:",
    ].join('; ');
}

/**
 * Next.js imports `next.config.mjs` without a bundler, so this file reads `SEO_DISALLOW_BOTS` instead of
 * importing `@utils/env`.
 * Next.js calls `headers()` at build time, so `X-Robots-Tag` needs `SEO_DISALLOW_BOTS` set for the build.
 *
 * @returns {Array<{ source: string; headers: Array<{ key: string; value: string }> }>}
 */
export function buildHeaders() {
    const headers = [
        { headers: BASE_SECURITY_HEADERS, source: '/:path*' },
        {
            headers: [{ key: 'Content-Security-Policy', value: buildContentSecurityPolicy() }],
            source: APP_CSP_SOURCE,
        },
        ...SITEMAP_PATHS.map(source => ({ headers: SEO_FILE_HEADERS, source })),
    ];

    if (process.env.SEO_DISALLOW_BOTS === 'true') {
        headers.push({ headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }], source: '/:path*' });
    }

    return headers;
}
