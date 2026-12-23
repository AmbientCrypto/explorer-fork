import { gen } from '@__fixtures__/gen';
import { Cluster } from '@utils/cluster';
import { create } from 'superstruct';
import { describe, expect, it } from 'vitest';

import { ChainId } from '../chain-id';
import { GENESIS_HASHES, GenesisHashFromString } from '../const';
import { getChainId } from '../get-chain-id';

describe('getChainId', () => {
    describe('Ambient clusters', () => {
        it.each([Cluster.Mainnet, Cluster.Testnet, Cluster.Devnet, Cluster.Edgenet])(
            'should return undefined when no Solana genesisHash is present on cluster %s',
            cluster => {
                expect(getChainId(cluster)).toBeUndefined();
                expect(getChainId(cluster, GENESIS_HASHES.AMBIENT_KALGAN)).toBeUndefined();
            },
        );

        it.each([
            [Cluster.Mainnet, GENESIS_HASHES.MAINNET, ChainId.MAINNET],
            [Cluster.Devnet, GENESIS_HASHES.DEVNET, ChainId.DEVNET],
            [Cluster.Testnet, GENESIS_HASHES.TESTNET, ChainId.TESTNET],
        ])(
            'should resolve Solana chainId when a Solana genesisHash is provided on cluster %s',
            (cluster, genesisHash, expected) => {
                expect(getChainId(cluster, genesisHash)).toBe(expected);
            },
        );
    });

    describe('Custom cluster', () => {
        const cluster = Cluster.Custom;

        it('should return undefined when no genesisHash provided', () => {
            expect(getChainId(cluster)).toBeUndefined();
        });

        it.each([
            [GENESIS_HASHES.MAINNET, ChainId.MAINNET],
            [GENESIS_HASHES.DEVNET, ChainId.DEVNET],
            [GENESIS_HASHES.TESTNET, ChainId.TESTNET],
        ])('should return correct chainId for %s genesisHash', (genesisHash, expected) => {
            expect(getChainId(cluster, genesisHash)).toBe(expected);
        });

        it('should return undefined for Ambient Kalgan and unknown genesis hashes', () => {
            expect(getChainId(cluster, GENESIS_HASHES.AMBIENT_KALGAN)).toBeUndefined();
            expect(getChainId(cluster, create(gen.blockhash(), GenesisHashFromString))).toBeUndefined();
        });
    });
});
