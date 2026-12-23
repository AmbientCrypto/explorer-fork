import type { InstructionParser } from '@entities/instruction-parser';
import { AUCTION_PROGRAM_ID, type AuctionDecodedInstruction } from '@explorer/decoder-auction';

import { AUCTION_PROGRAM_LABEL, parseAuctionInstruction } from './auction-parser';

/**
 * Decodes raw Ambient Auction instructions client-side via the Codama IDL.
 * `fromParsed` is omitted so legacy RPC `jsonParsed` auction instructions pass through unchanged.
 */
export const auctionInstructionParser: InstructionParser<AuctionDecodedInstruction> = {
    fromTransaction: parseAuctionInstruction,
    programId: AUCTION_PROGRAM_ID,
    programLabel: AUCTION_PROGRAM_LABEL,
};
