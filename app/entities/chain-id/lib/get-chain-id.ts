import { Cluster } from '@utils/cluster';

import { ChainId } from './chain-id';
import { GENESIS_HASHES, type GenesisHash } from './const';

function getChainIdFromGenesisHash(genesisHash: GenesisHash): ChainId | undefined {
    switch (genesisHash) {
        case GENESIS_HASHES.MAINNET:
            return ChainId.MAINNET;
        case GENESIS_HASHES.DEVNET:
            return ChainId.DEVNET;
        case GENESIS_HASHES.TESTNET:
            return ChainId.TESTNET;
        default:
            return undefined;
    }
}

export function getChainId(cluster: Cluster, genesisHash?: GenesisHash): ChainId | undefined {
    // Built-in Ambient clusters point at Kalgan rather than Solana, so Solana's token-list ChainId
    // is resolved strictly from a verified Solana genesis hash rather than the Cluster enum arm.
    if (cluster === Cluster.Edgenet) return undefined;
    return genesisHash ? getChainIdFromGenesisHash(genesisHash) : undefined;
}
