import { isBlockhash } from '@solana/kit';
import { create, define } from 'superstruct';

declare const genesisHash: unique symbol;

// The separate brand keeps a genesis hash apart from a recent blockhash.
export type GenesisHash = string & { readonly [genesisHash]: true };

export const GenesisHashFromString = define<GenesisHash>('GenesisHashFromString', value =>
    typeof value === 'string' && isBlockhash(value) ? true : 'Expected a base58-encoded genesis hash',
);

/// Known genesis hashes for Ambient and Solana clusters.
export const GENESIS_HASHES = {
    AMBIENT_KALGAN: create('SM51LpJuXXxRntvq74tEVgzkFoQ63uVp6aGyqEbEQK8', GenesisHashFromString),
    DEVNET: create('EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG', GenesisHashFromString),
    MAINNET: create('5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d', GenesisHashFromString),
    TESTNET: create('4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY', GenesisHashFromString),
} as const;

export function isAmbientKalganGenesis(genesisHash?: string): boolean {
    return genesisHash === GENESIS_HASHES.AMBIENT_KALGAN;
}

export function isSolanaMainnetGenesis(genesisHash?: string): boolean {
    return genesisHash === GENESIS_HASHES.MAINNET;
}

export function isSolanaDevnetGenesis(genesisHash?: string): boolean {
    return genesisHash === GENESIS_HASHES.DEVNET;
}

export function isSolanaGenesis(genesisHash?: string): boolean {
    return (
        genesisHash === GENESIS_HASHES.MAINNET ||
        genesisHash === GENESIS_HASHES.DEVNET ||
        genesisHash === GENESIS_HASHES.TESTNET
    );
}
