import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildContentSecurityPolicy, buildHeaders } from '../headers.mjs';

const SEO_CACHE = 'public, max-age=3600, stale-while-revalidate=86400';

function robotsTagEntries() {
    return buildHeaders().filter(entry => entry.headers.some(header => header.key === 'X-Robots-Tag'));
}

function securityHeaderEntry() {
    return buildHeaders().find(
        entry => entry.source === '/:path*' && entry.headers.some(header => header.key === 'X-Content-Type-Options'),
    );
}

function cspEntry() {
    return buildHeaders().find(entry => entry.headers.some(header => header.key === 'Content-Security-Policy'));
}

function parseDirectives(csp: string): Map<string, string[]> {
    return new Map(
        csp.split('; ').map(directive => {
            const [name, ...values] = directive.split(' ');
            return [name ?? '', values];
        }),
    );
}

describe('next headers', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('should apply base security headers across every path', () => {
        expect(securityHeaderEntry()).toEqual({
            headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                {
                    key: 'Permissions-Policy',
                    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
                },
                { key: 'X-Frame-Options', value: 'DENY' },
            ],
            source: '/:path*',
        });
    });

    it('should set Content-Security-Policy on app routes while excluding /api/metadata/proxy', () => {
        const entry = cspEntry();
        expect(entry?.source).toBe('/((?!api/metadata/proxy(?:/|$)).*)');
        expect(entry?.headers).toEqual([{ key: 'Content-Security-Policy', value: buildContentSecurityPolicy() }]);
    });

    it('should omit unsafe-eval from production CSP and allow only dev fast refresh', () => {
        const prodDirectives = parseDirectives(buildContentSecurityPolicy({ isDevelopment: false }));
        const devDirectives = parseDirectives(buildContentSecurityPolicy({ isDevelopment: true }));

        expect(prodDirectives.get('default-src')).toEqual(["'self'"]);
        expect(prodDirectives.get('base-uri')).toEqual(["'self'"]);
        expect(prodDirectives.get('form-action')).toEqual(["'self'"]);
        expect(prodDirectives.get('frame-ancestors')).toEqual(["'none'"]);
        expect(prodDirectives.get('object-src')).toEqual(["'none'"]);
        expect(prodDirectives.get('script-src')).not.toContain("'unsafe-eval'");
        expect(prodDirectives.get('connect-src')).toContain('https:');
        expect(prodDirectives.get('connect-src')).toContain('wss:');
        expect(prodDirectives.get('connect-src')).toContain('http://localhost:*');
        expect(prodDirectives.get('connect-src')).toContain('http://127.0.0.1:*');
        expect(prodDirectives.get('connect-src')).toContain('ws://localhost:*');
        expect(prodDirectives.get('connect-src')).toContain('ws://127.0.0.1:*');
        expect(prodDirectives.get('connect-src')).not.toContain('http:');
        expect(buildContentSecurityPolicy({ isDevelopment: false })).not.toContain('[::1]');
        expect(buildContentSecurityPolicy({ isDevelopment: true })).not.toContain('[::1]');

        expect(devDirectives.get('script-src')).toContain("'unsafe-eval'");
    });

    it.each(['/sitemap.xml', '/default-sitemap.xml', '/accounts-sitemap.xml'])(
        'should cache %s for an hour',
        source => {
            const entry = buildHeaders().find(e => e.source === source);
            expect(entry?.headers).toEqual([{ key: 'Cache-Control', value: SEO_CACHE }]);
        },
    );

    it('should skip robots.txt because its route handler sets Cache-Control', () => {
        expect(buildHeaders().some(entry => entry.source === '/robots.txt')).toBe(false);
    });

    it('should not send X-Robots-Tag when the flag is not set', () => {
        expect(robotsTagEntries()).toEqual([]);
    });

    it('should not send X-Robots-Tag when the flag is explicitly false', () => {
        vi.stubEnv('SEO_DISALLOW_BOTS', 'false');

        expect(robotsTagEntries()).toEqual([]);
    });

    it('should send X-Robots-Tag on every path when the flag is true', () => {
        vi.stubEnv('SEO_DISALLOW_BOTS', 'true');

        expect(robotsTagEntries()).toEqual([
            { headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }], source: '/:path*' },
        ]);
    });

    it('should keep caching the sitemaps when the flag is true', () => {
        vi.stubEnv('SEO_DISALLOW_BOTS', 'true');

        const entry = buildHeaders().find(e => e.source === '/sitemap.xml');
        expect(entry?.headers).toEqual([{ key: 'Cache-Control', value: SEO_CACHE }]);
    });
});
