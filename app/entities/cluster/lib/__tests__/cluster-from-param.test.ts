import { afterEach, describe, expect, it, vi } from 'vitest';

import { Cluster, MAINNET_BETA_URL } from '../cluster';
import { clusterFromParam, resolveServerClusterUrl, serverClusterUrlFromParam } from '../cluster-from-param';

// In a hook, not a test body: a failed assertion would otherwise leave a blanked env var to decide what
// the describes below resolve, turning one failure into a cascade.
afterEach(() => vi.unstubAllEnvs());

describe('clusterFromParam', () => {
    it('should parse each known cluster value', () => {
        expect(clusterFromParam('0')).toBe(Cluster.Mainnet);
        expect(clusterFromParam('1')).toBe(Cluster.Testnet);
        expect(clusterFromParam('2')).toBe(Cluster.Devnet);
        expect(clusterFromParam('3')).toBe(Cluster.Custom);
        expect(clusterFromParam('4')).toBe(Cluster.Edgenet);
    });

    it('should return undefined for out-of-range numbers', () => {
        expect(clusterFromParam('5')).toBeUndefined();
        expect(clusterFromParam('-1')).toBeUndefined();
        expect(clusterFromParam('999')).toBeUndefined();
    });

    it('should return undefined for non-numeric strings', () => {
        expect(clusterFromParam('mainnet-beta')).toBeUndefined();
        expect(clusterFromParam('')).toBeUndefined();
        expect(clusterFromParam('NaN')).toBeUndefined();
    });
});

// A route that cannot tell these two apart either reports every caller's typo, or says nothing at all
// about its own deployment having no endpoint for a cluster it serves.
describe('resolveServerClusterUrl', () => {
    it('should resolve a known cluster', () => {
        expect(resolveServerClusterUrl('0')).toEqual({
            cluster: Cluster.Mainnet,
            kind: 'ok',
            url: expect.any(String),
        });
    });

    it('should resolve edgenet, which is server-resolvable', () => {
        expect(resolveServerClusterUrl('4')).toEqual({
            cluster: Cluster.Edgenet,
            kind: 'ok',
            url: expect.any(String),
        });
    });

    it.each([
        ['the custom cluster', '3'],
        ['an unknown cluster', '999'],
        ['a malformed param', '01'],
        ['a padded param', ' 0 '],
        ['an empty param', ''],
    ])('should refuse %s as the caller’s input', (_reason, value) => {
        expect(resolveServerClusterUrl(value)).toEqual({ kind: 'refused' });
    });

    it('should fall back to the default endpoint when MAINNET_RPC_URL is blank', () => {
        vi.stubEnv('MAINNET_RPC_URL', '');

        expect(resolveServerClusterUrl('0')).toEqual({
            cluster: Cluster.Mainnet,
            kind: 'ok',
            url: MAINNET_BETA_URL,
        });
    });
});

describe('serverClusterUrlFromParam', () => {
    it('should map an ok resolution to its URL and anything else to undefined', () => {
        expect(resolveServerClusterUrl('0')).toMatchObject({ kind: 'ok', url: serverClusterUrlFromParam('0') });
        expect(serverClusterUrlFromParam('3')).toBeUndefined();

        vi.stubEnv('MAINNET_RPC_URL', '');
        expect(serverClusterUrlFromParam('0')).toBe(MAINNET_BETA_URL);
    });
});
