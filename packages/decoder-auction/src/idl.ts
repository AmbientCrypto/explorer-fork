import type { RootNode } from 'codama';

// Source: ambient-xyz/auction-api@4b93602d966017568eabfa85c52458e27327278a:codama/ambient_auction_v2.json
import rawIdl from './idl/ambient-auction-v2.json' with { type: 'json' };

function loadAuctionCodamaIdl(idl: unknown): RootNode {
    if (!idl || typeof idl !== 'object' || !('kind' in idl) || idl.kind !== 'rootNode') {
        throw new Error('Invalid Ambient Auction Codama IDL rootNode');
    }
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- validated Codama rootNode JSON artifact
    return idl as RootNode;
}

export const AUCTION_CODAMA_IDL: RootNode = loadAuctionCodamaIdl(rawIdl);
