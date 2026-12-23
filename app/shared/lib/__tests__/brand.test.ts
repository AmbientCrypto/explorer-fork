import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EXPLORER_BASE_URL } from '@utils/env';
import { describe, expect, it } from 'vitest';

import {
    AMBIENT_MARK_PATH,
    BRAND,
    formatExplorerTitle,
    formatNativeUnitLabel,
    resolveExplorerBaseUrl,
} from '@/app/shared/lib/brand';

describe('brand configuration', () => {
    it('should expose Ambient Explorer branding defaults', () => {
        expect(BRAND.explorerName).toBe('Ambient Explorer');
        expect(BRAND.networkName).toBe('Ambient');
        expect(BRAND.tokenSymbol).toBe('AMB');
        expect(BRAND.tokenDecimals).toBe(9);
        expect(BRAND.defaultExplorerUrl).toBe('https://explorer.ambient.xyz');
        expect(BRAND.repoUrl).toBe('https://github.com/AmbientCrypto/explorer-fork');
        expect(AMBIENT_MARK_PATH.length).toBeGreaterThan(100);
    });

    it('should format titles and native token labels consistently', () => {
        expect(formatExplorerTitle('Explorer')).toBe('Explorer | Ambient');
        expect(formatNativeUnitLabel('Balance')).toBe('Balance (AMB)');
    });

    it('should resolve canonical base URL with fallback and trailing-slash normalization', () => {
        expect(resolveExplorerBaseUrl(undefined)).toBe('https://explorer.ambient.xyz');
        expect(resolveExplorerBaseUrl('')).toBe('https://explorer.ambient.xyz');
        expect(resolveExplorerBaseUrl('   ')).toBe('https://explorer.ambient.xyz');
        expect(resolveExplorerBaseUrl('https://staging.explorer.ambient.xyz///')).toBe(
            'https://staging.explorer.ambient.xyz',
        );
        expect(EXPLORER_BASE_URL).toBe('https://explorer.ambient.xyz');
    });

    it('should wire public manifest and sitemaps to Ambient Explorer', () => {
        const manifest = JSON.parse(readFileSync(join(process.cwd(), 'public/manifest.json'), 'utf8')) as {
            name: string;
            short_name: string;
        };
        expect(manifest.short_name).toBe('Ambient Explorer');
        expect(manifest.name).toBe(BRAND.description);

        for (const file of ['public/sitemap.xml', 'public/default-sitemap.xml', 'public/accounts-sitemap.xml']) {
            const xml = readFileSync(join(process.cwd(), file), 'utf8');
            expect(xml).toContain('https://explorer.ambient.xyz');
            expect(xml).not.toContain('explorer.solana.com');
        }
    });
});
