import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { GENESIS_HASHES } from '@entities/chain-id';
import { Cluster } from '@utils/cluster';
import { EXPLORER_BASE_URL } from '@utils/env';
import { describe, expect, it } from 'vitest';

import {
    AMBIENT_MARK_PATH,
    BRAND,
    formatExplorerTitle,
    formatNativeUnitLabel,
    getNativeTokenSymbol,
    isSolanaGenesis,
    isSolanaNetwork,
    resolveExplorerBaseUrl,
    SOLANA_TOKEN_SYMBOL,
} from '@/app/shared/lib/brand';

const AMBIENT_KALGAN_GENESIS = 'SM51LpJuXXxRntvq74tEVgzkFoQ63uVp6aGyqEbEQK8';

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
        expect(formatNativeUnitLabel('Balance', SOLANA_TOKEN_SYMBOL)).toBe('Balance (SOL)');
    });

    it('should resolve AMB for Ambient clusters and SOL for Solana Edgenet or verified Solana genesis hashes', () => {
        expect(getNativeTokenSymbol(Cluster.Mainnet)).toBe('AMB');
        expect(getNativeTokenSymbol(Cluster.Mainnet, AMBIENT_KALGAN_GENESIS)).toBe('AMB');
        expect(getNativeTokenSymbol(Cluster.Testnet, AMBIENT_KALGAN_GENESIS)).toBe('AMB');
        expect(getNativeTokenSymbol(Cluster.Devnet, AMBIENT_KALGAN_GENESIS)).toBe('AMB');
        expect(getNativeTokenSymbol(Cluster.Custom, AMBIENT_KALGAN_GENESIS)).toBe('AMB');
        expect(getNativeTokenSymbol(Cluster.Custom)).toBe('AMB');

        expect(getNativeTokenSymbol(Cluster.Edgenet)).toBe('SOL');
        expect(getNativeTokenSymbol('edgenet')).toBe('SOL');
        expect(getNativeTokenSymbol(Cluster.Custom, GENESIS_HASHES.MAINNET)).toBe('SOL');
        expect(getNativeTokenSymbol(Cluster.Custom, GENESIS_HASHES.DEVNET)).toBe('SOL');
        expect(getNativeTokenSymbol(Cluster.Custom, GENESIS_HASHES.TESTNET)).toBe('SOL');
        expect(getNativeTokenSymbol(Cluster.Mainnet, GENESIS_HASHES.MAINNET)).toBe('SOL');

        expect(isSolanaGenesis(GENESIS_HASHES.MAINNET)).toBe(true);
        expect(isSolanaGenesis(AMBIENT_KALGAN_GENESIS)).toBe(false);
        expect(isSolanaNetwork(Cluster.Mainnet, AMBIENT_KALGAN_GENESIS)).toBe(false);
        expect(isSolanaNetwork(Cluster.Edgenet)).toBe(true);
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
