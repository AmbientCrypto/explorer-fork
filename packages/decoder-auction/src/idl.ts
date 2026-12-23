import type { RootNode } from 'codama';

import rawIdl from './idl/ambient-auction-v2.json' with { type: 'json' };

function loadAuctionCodamaIdl(idl: unknown): RootNode {
    if (!idl || typeof idl !== 'object' || !('kind' in idl) || idl.kind !== 'rootNode') {
        throw new Error('Invalid Ambient Auction Codama IDL rootNode');
    }
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- validated Codama rootNode JSON artifact
    return idl as RootNode;
}

export const AUCTION_CODAMA_IDL: RootNode = loadAuctionCodamaIdl(rawIdl);
