import { GENESIS_HASHES } from '@entities/chain-id';
import { Cluster } from '@utils/cluster';
import { describe, expect, it } from 'vitest';

import { programSearchProvider } from '../program-search-provider';
import { verifiedProgramsSearchProvider } from '../verified-programs-search-provider';
import { createSearchContext } from './provider-test-utils';

describe('verifiedProgramsSearchProvider', () => {
    it('should return empty on Ambient Kalgan and when genesisHash is unset', async () => {
        expect(
            await verifiedProgramsSearchProvider.search(
                'jup',
                createSearchContext({ cluster: Cluster.Mainnet, genesisHash: GENESIS_HASHES.AMBIENT_KALGAN }),
            ),
        ).toEqual([]);
        expect(await verifiedProgramsSearchProvider.search('jup', createSearchContext())).toEqual([]);
    });

    it('should return verified Solana programs on a Custom cluster with Solana mainnet genesis hash', async () => {
        const results = await verifiedProgramsSearchProvider.search(
            'jup',
            createSearchContext({ cluster: Cluster.Custom, genesisHash: GENESIS_HASHES.MAINNET }),
        );
        expect(results.length).toBeGreaterThan(0);
        expect(results[0]?.options.every(option => option.verified === true)).toBe(true);
    });
});

describe('programSearchProvider verified badge gating', () => {
    it('should not attach OSecure verified badges on Ambient Kalgan', async () => {
        const results = await programSearchProvider.search(
            'Token',
            createSearchContext({ cluster: Cluster.Mainnet, genesisHash: GENESIS_HASHES.AMBIENT_KALGAN }),
        );
        const options = results.flatMap(group => group.options);
        expect(options.length).toBeGreaterThan(0);
        expect(options.some(option => option.verified === true)).toBe(false);
    });
});
