import { gen } from '@__fixtures__/gen';
import { is } from 'superstruct';
import { describe, expect, it } from 'vitest';

import {
    GENESIS_HASHES,
    GenesisHashFromString,
    isAmbientKalganGenesis,
    isSolanaDevnetGenesis,
    isSolanaGenesis,
    isSolanaMainnetGenesis,
} from '../const';

describe('GenesisHashFromString', () => {
    it('should accept a base58-encoded hash', () => {
        expect(is(gen.blockhash(), GenesisHashFromString)).toBe(true);
    });

    it('should reject an RPC URL', () => {
        expect(is('https://api.mainnet-beta.solana.com', GenesisHashFromString)).toBe(false);
    });
});

describe('genesis hash helpers', () => {
    it('should identify the Ambient Kalgan genesis hash without matching Solana clusters', () => {
        expect(GENESIS_HASHES.AMBIENT_KALGAN).toBe('SM51LpJuXXxRntvq74tEVgzkFoQ63uVp6aGyqEbEQK8');
        expect(isAmbientKalganGenesis(GENESIS_HASHES.AMBIENT_KALGAN)).toBe(true);
        expect(isSolanaMainnetGenesis(GENESIS_HASHES.AMBIENT_KALGAN)).toBe(false);
        expect(isSolanaDevnetGenesis(GENESIS_HASHES.AMBIENT_KALGAN)).toBe(false);
        expect(isSolanaGenesis(GENESIS_HASHES.AMBIENT_KALGAN)).toBe(false);
    });

    it('should identify Solana genesis hashes', () => {
        expect(isSolanaMainnetGenesis(GENESIS_HASHES.MAINNET)).toBe(true);
        expect(isSolanaDevnetGenesis(GENESIS_HASHES.DEVNET)).toBe(true);
        expect(isSolanaGenesis(GENESIS_HASHES.MAINNET)).toBe(true);
        expect(isSolanaGenesis(GENESIS_HASHES.DEVNET)).toBe(true);
        expect(isSolanaGenesis(GENESIS_HASHES.TESTNET)).toBe(true);
        expect(isSolanaGenesis(undefined)).toBe(false);
        expect(isAmbientKalganGenesis(GENESIS_HASHES.MAINNET)).toBe(false);
    });
});
